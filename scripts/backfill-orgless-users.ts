// Safety backfill: the removed "individual" signup flow created users with no
// organisation — accounts that cannot reach any org-scoped feature. Give each
// stranded user a personal organisation and make them its Admin.
//
// Idempotent (only touches users with orgId = null). SUPER_ADMINs are skipped
// and reported: platform operators may be org-less on purpose.
//
// Run:  set -a; source .env; set +a
//       npx tsx scripts/backfill-orgless-users.ts [--dry-run]
import { prisma } from "../src/lib/prisma";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const orphans = await prisma.user.findMany({
    where: { orgId: null },
    select: { id: true, email: true, name: true, role: true },
  });

  if (orphans.length === 0) {
    console.log("No org-less users — nothing to do.");
    return;
  }

  for (const user of orphans) {
    if (user.role === "SUPER_ADMIN") {
      console.log(`skip  ${user.email} (SUPER_ADMIN — platform operator)`);
      continue;
    }

    const orgName = `${user.name?.trim() || user.email.split("@")[0]}'s organisation`;
    if (dryRun) {
      console.log(
        `would create "${orgName}" and promote ${user.email} to ADMIN`,
      );
      continue;
    }

    await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: orgName, billingEmail: user.email },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { orgId: org.id, role: "ADMIN" },
      });
    });
    console.log(`fixed ${user.email} → "${orgName}" (ADMIN)`);
  }

  const remaining = await prisma.user.count({
    where: { orgId: null, role: { not: "SUPER_ADMIN" } },
  });
  console.log(`done — non-operator org-less users remaining: ${remaining}`);
}

main().finally(() => prisma.$disconnect());
