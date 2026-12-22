import { requireUser } from "@/lib/auth";
import { HostScreen } from "./HostScreen";

export const metadata = { title: "Quizz — Partie en direct" };

export default async function LivePage({ params }: PageProps<"/live/[pin]">) {
  const { pin } = await params;
  await requireUser(`/live/${pin}`);
  return <HostScreen pin={pin} />;
}
