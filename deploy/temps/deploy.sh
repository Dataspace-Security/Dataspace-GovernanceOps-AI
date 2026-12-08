#!/usr/bin/env bash
# Deploy one governance-ops image to Temps. Runs on the Temps control plane as
# the forced command of the deploy key the Image workflow uses, so that key can
# do this and nothing else:
#
#   restrict,command="/home/deploy/govops/deploy.sh" ssh-ed25519 AAAA... govops-deploy
#
# The image reference arrives as the SSH command (SSH_ORIGINAL_COMMAND); a
# short-lived registry token (the workflow's GITHUB_TOKEN) arrives on stdin.
#
#   1. Pull both platforms of the image. Temps decides which nodes may run an
#      image from the platforms held locally on the control plane, and its own
#      pull fetches only amd64, so without the arm64 variant oracle-main and
#      oracle-vm2-dss are excluded. The token is used from a throwaway Docker
#      config, so the control plane's own ghcr.io login is untouched.
#   2. Hand the image to Temps with deploy:image. Migrations need no step here:
#      the container entrypoint runs `prisma migrate deploy` on start, and
#      Prisma's advisory lock serialises the replicas.
#   3. Remove older governance-ops images from this host's store, keeping the
#      newest KEEP_IMAGES (default 3) so a rollback to a recent release does not
#      need a registry token. Each image is ~6 GB with both platforms.
#
# This file is installed by hand as ~/govops/deploy.sh (it is the deploy key's
# forced command, so CI must not be able to change it). After changing it in
# the repository, copy it there again.
set -euo pipefail

IMAGE_REPO="ghcr.io/dataspace-security/dataspace-governanceops-ai"
IMAGE_RE='^ghcr\.io/dataspace-security/dataspace-governanceops-ai:main-[0-9a-f]{40}$'
TEMPS_PROJECT="${GOVOPS_TEMPS_PROJECT:-governance-ops}"
TEMPS_ENVIRONMENT="${GOVOPS_TEMPS_ENVIRONMENT:-production}"
KEEP_IMAGES="${GOVOPS_KEEP_IMAGES:-3}"
LOCK="${GOVOPS_DEPLOY_LOCK:-$HOME/govops/.deploy.lock}"

image="${SSH_ORIGINAL_COMMAND:-${1:-}}"
if ! [[ "$image" =~ $IMAGE_RE ]]; then
    echo "deploy.sh: refusing image reference '$image'" >&2
    exit 2
fi

# One deploy at a time: a second one waits for the first instead of racing it.
mkdir -p "$(dirname "$LOCK")"
exec 9>"$LOCK"
if ! flock -w 1800 9; then
    echo "::error::another governance-ops deploy held the lock for 30 minutes" >&2
    exit 1
fi

docker_cfg=""
if [ ! -t 0 ]; then
    token="$(head -c 4096 || true)"
    if [ -n "$token" ]; then
        docker_cfg="$(mktemp -d)"
        trap 'rm -rf "$docker_cfg"' EXIT
        # Quiet on success (Docker warns that the throwaway config is unencrypted).
        if ! printf '%s' "$token" | DOCKER_CONFIG="$docker_cfg" \
            docker login ghcr.io -u govops-deploy --password-stdin >/dev/null 2>"$docker_cfg/login.err"; then
            cat "$docker_cfg/login.err" >&2
            echo "::error::ghcr.io login with the supplied token failed" >&2
            exit 1
        fi
        unset token
    fi
fi
pull() {
    if [ -n "$docker_cfg" ]; then DOCKER_CONFIG="$docker_cfg" docker pull -q "$@"; else docker pull -q "$@"; fi
}

echo "==> pulling $image (arm64 and amd64)"
for platform in linux/arm64 linux/amd64; do
    for attempt in 1 2 3; do
        pull --platform "$platform" "$image" >/dev/null && break
        if [ "$attempt" = 3 ]; then
            echo "::error::could not pull $platform of $image" >&2
            exit 1
        fi
        sleep 10
    done
done
# Both variants must be in the local store, or Temps leaves the arm64 nodes out.
platforms="$(docker image inspect --platform linux/arm64 "$image" --format '{{.Architecture}}' 2>/dev/null || true)"
if [ "$platforms" != "arm64" ]; then
    echo "::error::the arm64 variant of $image is not in the local image store" >&2
    exit 1
fi

echo "==> deploying to Temps ($TEMPS_PROJECT/$TEMPS_ENVIRONMENT)"
npx -y @temps-sdk/cli --target-context temps-local deploy:image \
    --image "$image" \
    -p "$TEMPS_PROJECT" \
    -e "$TEMPS_ENVIRONMENT" \
    --health-check-path /api/health \
    -y --timeout 900

echo "==> pruning older $IMAGE_REPO images (keeping $KEEP_IMAGES)"
# Newest first by creation time; never the one just deployed.
docker image ls "$IMAGE_REPO" --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' \
    | grep -v '|.*:<none>$' | sort -r | cut -d'|' -f2 \
    | grep -vxF "$image" | tail -n +"$KEEP_IMAGES" \
    | while read -r old; do
        docker image rm "$old" >/dev/null 2>&1 && echo "removed $old" || echo "kept $old (in use)"
    done

echo "==> deployed $image"
