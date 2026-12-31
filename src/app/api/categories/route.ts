import { connection, NextResponse } from "next/server";
import { apiServerError } from "@/lib/api";
import { logServerError } from "@/lib/server-log";
import { getAllCategories } from "@/lib/data";

export async function GET() {
  // Categories change from the admin, so resolve this route per request
  // instead of baking the list into the build. The data function itself
  // still uses the "categories" cache tag and is revalidated on save/delete.
  await connection();
  try {
    const categories = await getAllCategories();
    // Every active category in the database is returned, matching the header.
    return NextResponse.json(
      { categories },
      { headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600" } },
    );
  } catch (error) {
    logServerError("categories:list", error);
    return apiServerError("Categories could not be loaded. Please try again.");
  }
}
