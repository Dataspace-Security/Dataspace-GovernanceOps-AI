import { FranchiseAttestationForm } from "./FranchiseAttestationForm";

export const dynamic = "force-dynamic";

export default async function FranchiseAttestationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <FranchiseAttestationForm token={token} />
    </div>
  );
}
