import { redirect } from "next/navigation";
export default async function EventRoot({ params }: { params: Promise<{ slug: string }> }) { redirect(`/e/${(await params).slug}/kiosk`); }
