import { ConsentPage } from "../../../features/mcp/connection";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string }>;
}) {
  const params = await searchParams;
  return <ConsentPage authorizationId={params.authorization_id || ""} />;
}
