import { LogOut } from "lucide-react";
import { AccountForm } from "@/components/doctor-forms";
import { signOut } from "@/lib/auth-actions";
import { requireDoctor } from "@/lib/auth";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const me = await requireDoctor();
  return (
    <>
      <h1 className="mb-5 text-2xl font-bold sm:text-3xl">Account</h1>
      <AccountForm me={me} />
      <form action={signOut} className="mt-5">
        <button className="btn btn-quiet"><LogOut className="size-5" /> Sign out</button>
      </form>
    </>
  );
}
