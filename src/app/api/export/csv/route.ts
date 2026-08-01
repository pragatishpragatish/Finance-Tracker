import { NextResponse } from "next/server";
import { exportUserData } from "@/features/settings/actions";

export async function GET() {
  try {
    const data = await exportUserData();
    const transactions = data.transactions;

    const headers = ["Date", "Type", "Amount", "Category", "Account", "Merchant", "Description"];
    const rows = transactions.map((t) => [
      t.date,
      t.type,
      t.amount,
      t.category ?? "",
      t.account,
      t.merchant ?? "",
      t.description ?? "",
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="transactions-${new Date().toISOString().split("T")[0]}.csv"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
