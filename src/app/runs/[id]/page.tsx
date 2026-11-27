import RunView from "@/components/RunView";

export const metadata = { title: "Live run · Fineprint" };

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RunView id={id} />;
}
