export type DepartmentFilter = "all" | "solar" | "electronics";

export const DEPARTMENT_FILTER_EVENT = "homesolar:department-filter";

/**
 * Applies a department filter to the Explore Products section and scrolls the
 * visitor down to the filter panel. Used by the landing hero tabs and the
 * in-section filter radios so both surfaces stay in sync.
 */
export function applyDepartmentFilter(department: DepartmentFilter) {
  window.dispatchEvent(
    new CustomEvent<{ department: DepartmentFilter }>(DEPARTMENT_FILTER_EVENT, {
      detail: { department },
    }),
  );
  const section = document.getElementById("in-stock");
  if (section) {
    section.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
