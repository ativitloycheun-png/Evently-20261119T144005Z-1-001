import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/ui";
import { getDb } from "@/db";
import { requireActor } from "@/lib/session";
import { getSurveyForEdit } from "@/services/surveys";
import { SurveyBuilder } from "./SurveyBuilder";

export const dynamic = "force-dynamic";
export default async function SurveyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await requireActor();
  if (actor.role === "report_viewer") redirect("/admin/reports");
  const s = await getSurveyForEdit(getDb(), actor, id);
  return (
    <>
      <PageHead tag="SURVEY BUILDER" title={s.event.name} desc="สร้างแบบสอบถาม ดูตัวอย่าง แล้วเผยแพร่ — คำตอบเก่าจะผูกกับเวอร์ชันที่ตอบเสมอ" actions={<Link className="secondary-btn" href={`/admin/events/${id}`}>← กลับไปที่ Event</Link>} />
      <SurveyBuilder eventId={id} theme={s.event.themeConfig.color} initial={{ title: s.survey.title, description: s.survey.description, questions: s.questions }}
        meta={{ status: s.survey.status, version: s.survey.version, responses: s.responseCount, unpublished: s.hasUnpublishedChanges }} eventPublished={s.event.status === "published"} />
    </>
  );
}
