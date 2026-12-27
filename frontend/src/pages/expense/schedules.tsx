import { useInstitutions, accountNames } from "../../hooks/accounts";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  currentUser,
  getRequest,
  patchRequest,
  deleteRequest,
} from "../../utils/api";
import { useState } from "react";
import { Pause, Play, Repeat2, Trash2 } from "lucide-react";
import {
  Confirm,
  PageTitle,
  Empty,
  Loading,
  AddLink,
  dateLabel,
  money,
  labelOf,
} from "../../components/ui";
type Schedule = {
  id: number;
  accountId?: number | null;
  title: string;
  amount: number;
  frequency: string;
  nextDate: string;
  active: boolean;
};
const path = "/recurring-expenses";
export default function Schedules() {
  const names = accountNames(useInstitutions().data);
  const query = useQuery({
    queryKey: ["recurring", currentUser()],
    queryFn: async () =>
      (await getRequest<{ data: Schedule[] }>(path)).data.data,
  });
  const change = useMutation({
    mutationFn: ({ id, active }: { id: number; active?: boolean }) =>
      active === undefined
        ? deleteRequest(path + "/" + id)
        : patchRequest(path + "/" + id, { active }),

    onError: (error) => toast.error(error.message),
  });
  const [selected, select] = useState<Schedule>();
  return (
    <>
      <PageTitle
        title="Recurring expenses"
        subtitle="Manage automatic payments and upcoming bills."
      >
        <AddLink />
      </PageTitle>
      <section className="panel">
        <div className="split">
          <h2>Payment schedules</h2>
          <span className="chip">
            {query.data?.filter((r) => r.active).length || 0} active
          </span>
        </div>
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <Empty title="Could not load schedules" />
        ) : !query.data.length ? (
          <Empty icon={Repeat2} title="No recurring expenses yet">
            <p>Turn on recurring expense when you add a payment.</p>
          </Empty>
        ) : (
          query.data.map((s) => (
            <article key={s.id} className="schedule">
              <span className="badge tint2">
                <Repeat2 />
              </span>
              <div className="row-name">
                <strong>{s.title}</strong>
                {s.accountId && (
                  <small className="source-account">
                    {names.get(s.accountId)}
                  </small>
                )}
                <small>
                  {labelOf(s.frequency)} · Next due {dateLabel(s.nextDate)}
                </small>
              </div>
              <strong>{money(s.amount)}</strong>
              <div className="actions">
                <button
                  className="btn outline"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ id: s.id, active: !s.active })}
                >
                  {s.active ? <Pause /> : <Play />}
                  {s.active ? "Pause" : "Resume"}
                </button>
                <button
                  className="icon trash"
                  title="Cancel schedule"
                  aria-label={"Cancel " + s.title}
                  disabled={change.isPending}
                  onClick={() => select(s)}
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))
        )}
        {selected && (
          <Confirm
            title="Cancel schedule?"
            detail={
              "Stop future payments for “" +
              selected.title +
              "”. Previous expenses will stay in your history."
            }
            onClose={() => select(undefined)}
            onConfirm={() =>
              change.mutate(
                { id: selected.id },
                { onSuccess: () => select(undefined) },
              )
            }
            busy={change.isPending}
          />
        )}
      </section>
      <p className="note">
        Schedules use UTC dates. Resuming a paused schedule posts payments
        missed during the pause.
      </p>
    </>
  );
}
