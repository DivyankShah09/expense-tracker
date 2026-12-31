import { AccountTransfers } from "./AccountTransfers";
import { useState } from "react";
import {
  ArrowLeftRight,
  Landmark,
  Plus,
  Pencil,
  Trash2,
  ChartNoAxesCombined,
  CreditCard,
  PiggyBank,
  Wallet,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  useInstitutions,
  institutionsPath,
  Account,
} from "../../hooks/accounts";
import { deleteRequest } from "../../utils/api";
import { AccountEditor, EditorTarget } from "../../components/AccountEditor";
import { PageTitle, Empty, Loading, Confirm } from "../../components/ui";
import "./accounts.css";

function AccountIcon({ type }: { type: Account["type"] }) {
  const Icon =
    type === "Credit card"
      ? CreditCard
      : type === "Savings"
        ? PiggyBank
        : type === "Chequing" || type === "Other"
          ? Wallet
          : ChartNoAxesCombined;
  return (
    <span
      className={
        "badge " +
        (Icon === CreditCard
          ? "tint1"
          : Icon === ChartNoAxesCombined
            ? "tint2"
            : Icon === PiggyBank
              ? "tint0"
              : "")
      }
    >
      <Icon />
    </span>
  );
}
function Tools({
  name,
  edit,
  remove,
}: {
  name: string;
  edit: () => void;
  remove: () => void;
}) {
  return (
    <div className="row-actions">
      <button className="icon" aria-label={"Edit " + name} onClick={edit}>
        <Pencil />
      </button>
      <button
        className="icon trash"
        aria-label={"Remove " + name}
        onClick={remove}
      >
        <Trash2 />
      </button>
    </div>
  );
}
export default function Accounts() {
  const banks = useInstitutions();
  const [adding, setAdding] = useState<"transfer" | number>();
  const hasFundingAccount = banks.data?.some((b) =>
    b.accounts.some((a) => a.type !== "Credit card"),
  );
  const [editor, edit] = useState<EditorTarget>();
  const [selected, select] = useState<{ name: string; url: string }>();
  const remove = useMutation({
    mutationFn: (url: string) => deleteRequest(url),
    onSuccess: () => {
      select(undefined);
      toast.success("Removed");
    },
    onError: (error) => {
      select(undefined);
      toast.error(error.message);
    },
  });
  return (
    <>
      <PageTitle
        title="Financial institutions"
        subtitle="Track your account balances and credit card debt."
      >
        <button
          className="btn outline"
          disabled={!hasFundingAccount}
          onClick={() => setAdding("transfer")}
        >
          <ArrowLeftRight />
          Record transfer
        </button>
        <button className="btn" onClick={() => edit({ kind: "institution" })}>
          <Plus />
          Add institution
        </button>
      </PageTitle>
      {banks.isLoading ? (
        <Loading />
      ) : banks.isError ? (
        <Empty title="Could not load institutions">
          <button className="text-link" onClick={() => banks.refetch()}>
            Try again
          </button>
        </Empty>
      ) : !banks.data?.length ? (
        <section className="panel">
          <Empty icon={Landmark} title="Where do you keep your money?">
            <p>
              Add a bank or brokerage, then choose an account when recording a
              transaction.
            </p>
            <button
              className="btn"
              onClick={() => edit({ kind: "institution" })}
            >
              Add your first institution
            </button>
          </Empty>
        </section>
      ) : (
        <div className="bank-grid">
          {banks.data.map((i) => (
            <section className="panel bank" key={i.id}>
              <div className="bank-heading">
                <span className="badge">
                  <Landmark />
                </span>
                <div>
                  <h2>{i.name}</h2>
                  <small>
                    {i.accounts.length}{" "}
                    {i.accounts.length === 1 ? "account" : "accounts"}
                  </small>
                </div>
                <Tools
                  name={i.name}
                  edit={() => edit({ kind: "institution", institution: i })}
                  remove={() =>
                    select({ name: i.name, url: institutionsPath + "/" + i.id })
                  }
                />
              </div>
              {i.accounts.map((a) => (
                <div className="bank-row" key={a.id}>
                  <AccountIcon type={a.type} />
                  <div>
                    <strong>{a.name}</strong>
                    <AccountBalance account={a} />
                    <small>
                      {a.type === "Credit card"
                        ? (a.openingBalance > 0
                            ? "Opening overpayment "
                            : "Opening debt ") +
                          cad.format(Math.abs(a.openingBalance))
                        : "Opening balance " + cad.format(a.openingBalance)}
                    </small>
                    {a.name.toLowerCase() !== a.type.toLowerCase() && (
                      <small>{a.type}</small>
                    )}
                    {a.type === "Credit card" &&
                      (hasFundingAccount ? (
                        <button
                          type="button"
                          className="btn pay-card"
                          onClick={() => setAdding(a.id)}
                        >
                          Pay credit card
                        </button>
                      ) : (
                        <small>
                          Add a non-card account to record a payment.
                        </small>
                      ))}
                  </div>
                  <Tools
                    name={a.name}
                    edit={() =>
                      edit({ kind: "account", institution: i, account: a })
                    }
                    remove={() =>
                      select({
                        name: a.name,
                        url: institutionsPath + "/accounts/" + a.id,
                      })
                    }
                  />
                </div>
              ))}
              <button
                className="text-link"
                aria-label={"Add account at " + i.name}
                onClick={() => edit({ kind: "account", institution: i })}
              >
                <Plus />
                Add account
              </button>
            </section>
          ))}
        </div>
      )}
      <p className="note">
        Balances include the opening balance and linked income, expenses and
        account transfers, and investment purchases and sales. Card purchases
        increase the amount owed.
      </p>
      {banks.data?.some((b) => b.accounts.length) && (
        <AccountTransfers
          banks={banks.data}
          adding={adding}
          close={() => setAdding(undefined)}
        />
      )}
      {editor && (
        <AccountEditor
          target={editor}
          onClose={() => edit(undefined)}
          onSave={() => {
            edit(undefined);
            toast.success("Saved");
          }}
        />
      )}
      {selected && (
        <Confirm
          title={"Remove " + selected.name + "?"}
          detail="Only empty institutions and accounts without transactions, transfers or recurring expenses can be removed."
          onClose={() => select(undefined)}
          busy={remove.isPending}
          onConfirm={() => remove.mutate(selected.url)}
        />
      )}
    </>
  );
}

const cad = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});
function AccountBalance({ account }: { account: Account }) {
  const card = account.type === "Credit card";
  const label = card
    ? account.balance < 0
      ? "Overpayment"
      : "Amount owed"
    : "Current balance";
  return (
    <div className="bank-balance">
      {label}{" "}
      <strong>
        {cad.format(card ? Math.abs(account.balance) : account.balance)}
      </strong>
    </div>
  );
}
