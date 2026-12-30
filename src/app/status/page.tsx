import type { Metadata } from "next";
import StatusView from "./StatusView";

export const metadata: Metadata = {
  title: "AmazeCC status",
  description: "Is AmazeCC working? Live checks of the AmazeCC server, VTOP and your connection.",
};

export default function StatusPage() {
  return <StatusView />;
}
