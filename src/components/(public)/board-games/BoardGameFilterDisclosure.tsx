import { PreservedQueryFields } from "@/components/query/PreservedQueryFields";
import { QueryFilterForm } from "@/components/query/QueryFilterForm";
import { QueryFilterDisclosure } from "@/components/query/QueryFilterDisclosure";
import type { AppliedQuery } from "@/libs/query-navigation";

const BASE_PATH = "/board-games";

type FilterOption = {
  value: string;
  label: string;
};

type BoardGameFilterDisclosureProps = {
  statusOptions: FilterOption[];
  categoryOptions: FilterOption[];
  locationOptions: FilterOption[];
  selectedStatuses?: string[];
  selectedCategories?: string[];
  selectedLocations?: string[];
  appliedQuery: AppliedQuery;
  clearFiltersHref: string;
  activeFilterCount: number;
};

export function BoardGameFilterDisclosure({
  statusOptions,
  categoryOptions,
  locationOptions,
  selectedStatuses,
  selectedCategories,
  selectedLocations,
  appliedQuery,
  clearFiltersHref,
  activeFilterCount,
}: BoardGameFilterDisclosureProps) {
  return (
    <QueryFilterDisclosure
      label={activeFilterCount > 0 ? `篩選 (${activeFilterCount})` : "篩選"}
      className="sm:block"
      panelClassName="sm:[--popover-width:40rem]"
      preserveDraft
    >
      <QueryFilterForm
        method="GET"
        action={BASE_PATH}
        appliedQuery={appliedQuery}
        ownedKeys={["status", "category", "location"]}
        clearHref={clearFiltersHref}
        actionsClassName="sm:col-span-3"
        className="grid min-w-0 gap-3 sm:grid-cols-3"
      >
        <PreservedQueryFields query={appliedQuery} ownedKeys={["status", "category", "location"]} />
        <FilterGroup label="狀態">
        {statusOptions.map((option) => (
          <FilterCheckbox
            key={option.value}
            name="status"
            option={option}
            defaultChecked={selectedStatuses?.includes(option.value)}
          />
        ))}
        </FilterGroup>
        <FilterGroup label="類型">
        {categoryOptions.map((option) => (
          <FilterCheckbox
            key={option.value}
            name="category"
            option={option}
            defaultChecked={selectedCategories?.includes(option.value)}
          />
        ))}
        </FilterGroup>
        <FilterGroup label="位置">
        {locationOptions.map((option) => (
          <FilterCheckbox
            key={option.value}
            name="location"
            option={option}
            defaultChecked={selectedLocations?.includes(option.value)}
          />
        ))}
        </FilterGroup>
      </QueryFilterForm>
    </QueryFilterDisclosure>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-xs font-semibold text-(--text-muted)">
        {label}
      </legend>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-1">
        {children}
      </div>
    </fieldset>
  );
}

function FilterCheckbox({
  name,
  option,
  defaultChecked,
}: {
  name: string;
  option: FilterOption;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex min-h-8 min-w-0 items-center gap-2 text-sm text-(--text-primary)">
      <input
        className="shrink-0"
        type="checkbox"
        name={name}
        value={option.value}
        defaultChecked={defaultChecked}
      />
      <span className="min-w-0 wrap-break-word">{option.label}</span>
    </label>
  );
}
