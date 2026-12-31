"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/lib/sync-engine";
import { Skeleton } from "@amazecontinuityprojects/amazeui";
import { Inbox, Send } from "lucide-react";
import { LoadingSpinner, ErrorDisplay, EmptyState } from "@/components/custom/shared";

import SelectField from "../shared/primitives/SelectField";
import { getTypedStorageItem, setTypedStorageItem, removeTypedStorageItem } from "@/lib/storage";
const Field = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0">
    <p className="text-xs font-semibold text-text-muted uppercase tracking-wider">{label}</p>
    <p className="text-sm font-medium text-text-primary break-words">{value || "—"}</p>
  </div>
);

const ROW_WINDOW = 80;

interface Creds {
  cookies: string[];
  authorizedID: string;
  csrf: string;
}

/** A single selectable option from an API payload. */
interface SelectOption {
  value: string;
  text: string;
}

/** One rendered row: array cells or an object keyed by header/column index. */
type TableRow = string[] | Record<string, string | number | undefined> | unknown[];

interface ApiTable {
  caption?: string;
  headers?: string[];
  rows?: TableRow[];
}

interface ApiMessages {
  warning?: string;
  error?: string;
  success?: string;
}

interface ApiFormField {
  label?: string;
  value?: string;
}

interface CascadingChild {
  selectOptions?: Record<string, SelectOption[]>;
  tables?: ApiTable[];
  error?: string;
}

interface CascadingField {
  options?: Array<{ text: string }>;
  children?: Record<string, CascadingChild>;
}

/** Shape of the generic API payloads rendered by this view. */
interface GenericApiResponse {
  success?: boolean;
  error?: string;
  message?: string;
  tables?: ApiTable[];
  keyValuePairs?: Record<string, string | number>;
  formFields?: Record<string, string | ApiFormField>;
  messages?: ApiMessages;
  selectOptions?: Record<string, SelectOption[]>;
  cascadingOptions?: Record<string, CascadingField>;
  semesters?: Record<string, GenericApiResponse>;
}

interface GenericApiViewProps {
  endpoint: string;
  title: string;
  creds: Creds;
  extraParams?: Record<string, unknown>;
  refreshKey?: number;
  writable?: boolean;
  allGradesData?: unknown;
}

const LS_PREFIX = "uni_cc_generic_";
const cache = new Map<string, GenericApiResponse>();

/**
 * Coerce an unvalidated API/storage payload into a GenericApiResponse.
 * Accepts a JSON string or an already-parsed value; returns null for anything
 * that is not a plain object.
 */
function toGenericApiResponse(value: unknown): GenericApiResponse | null {
  const parsed = typeof value === "string" ? JSON.parse(value) : value;
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as unknown as GenericApiResponse;
}
export const clearApiCache = () => {
  cache.clear();
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(LS_PREFIX) || k.startsWith("cache_"));
    keys.forEach((k) => removeTypedStorageItem(k));
  } catch {}
};

export default function GenericApiView({
  endpoint,
  title,
  creds,
  extraParams,
  refreshKey = 0,
  writable = false,
}: GenericApiViewProps) {
  const [data, setData] = useState<GenericApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string>("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [submitResult, setSubmitResult] = useState<GenericApiResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // API dumps can carry thousands of rows; render the first ROW_WINDOW rows
  // and hand out more on demand so a big payload doesn't build a giant DOM on
  // a phone.
  const [expandedTables, setExpandedTables] = useState<Set<number>>(new Set());
  const toggleExpandTable = useCallback((idx: number) => {
    setExpandedTables((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }, []);
  const credsRef = useRef(creds);
  credsRef.current = creds;
  const cacheKey = `${endpoint}:${selectedSemester || ""}:${JSON.stringify(extraParams || {})}`;

  const fetchData = useCallback(
    async (semesterId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const { cookies, authorizedID, csrf } = credsRef.current;

        if (authorizedID === "DEMO123") {
          await new Promise((resolve) => setTimeout(resolve, 300));
          let result: GenericApiResponse = {};
          if (endpoint === "hostel-counselling") {
            result = {
              tables: [
                {
                  caption: "Hostel Counselling Requests",
                  headers: [
                    "S.NO.",
                    "REQUEST FRIEND REGNO",
                    "BASKETID",
                    "ROOM CAPACITY",
                    "ROOM CATEGORY",
                    "OTP",
                    "OTP STATUS",
                  ],
                  rows: [
                    ["1", "25BYB1043", "4AC-DBL-COT-NORMAL", "4", "AC-DBL-COT", "6919", "OTP accepted by Room Leader"],
                  ],
                },
              ],
            };
          } else if (endpoint === "library-due") {
            result = {
              tables: [
                {
                  caption: "Active Library Dues",
                  headers: ["Book ID", "Title", "Issue Date", "Due Date", "Fine Amount"],
                  rows: [["BK-90123", "Introduction to Algorithms", "2026-06-10", "2026-06-25", "Rs. 0.00"]],
                },
              ],
            };
          } else if (endpoint === "ept-schedule") {
            result = {
              tables: [
                {
                  caption: "English Proficiency Test Schedule",
                  headers: ["Date", "Time", "Venue", "Seat Number"],
                  rows: [["2026-07-02", "10:00 AM", "Netaji Auditorium", "A-12"]],
                },
              ],
            };
          } else if (endpoint.includes("project")) {
            result = {
              tables: [
                {
                  caption: "Academic Projects Summary",
                  headers: ["Project Title", "Guide Name", "Status", "Review 1 Marks", "Review 2 Marks"],
                  rows: [["AmazeCC Developer Portal", "Dr. K. Srinivasan", "In Progress", "18/20", "19/20"]],
                },
              ],
            };
          } else {
            result = {
              tables: [
                {
                  caption: "Information Summary",
                  headers: ["Item", "Details", "Remarks"],
                  rows: [["Demo Mode Record", "Active", "No records found on VTOP server."]],
                },
              ],
            };
          }
          setData(result);
          return;
        }

        const body: Record<string, unknown> = { cookies, authorizedID, csrf, ...(extraParams || {}) };
        if (semesterId) body.semesterId = semesterId;
        const result = (await api(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        })) as unknown;
        const parsedResult = toGenericApiResponse(result) ?? {};
        if (parsedResult.success === false) {
          setError(parsedResult.error || parsedResult.message || "Failed to load data");
        } else {
          setData(parsedResult);
          const ck = `${endpoint}:${semesterId || ""}:${JSON.stringify(extraParams || {})}`;
          cache.set(ck, parsedResult);
          setTypedStorageItem(LS_PREFIX + ck, parsedResult);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Network error");
      } finally {
        setLoading(false);
      }
    },
    [endpoint, extraParams],
  );

  const restoreCache = useCallback(() => {
    const cached = cache.get(cacheKey);
    if (cached) {
      setData(cached);
      return true;
    }
    try {
      const stored: unknown = getTypedStorageItem(LS_PREFIX + cacheKey);
      const parsed = stored ? toGenericApiResponse(stored) : null;
      if (parsed) {
        cache.set(cacheKey, parsed);
        setData(parsed);
        return true;
      }
    } catch {}
    try {
      const stored: unknown = getTypedStorageItem("cache_" + endpoint);
      const parsed = stored ? toGenericApiResponse(stored) : null;
      if (parsed && parsed.success !== false) {
        cache.set(cacheKey, parsed);
        setData(parsed);
        return true;
      }
    } catch {}
    return false;
  }, [cacheKey, endpoint]);

  useEffect(() => {
    if (!restoreCache()) fetchData(selectedSemester || undefined);
  }, [fetchData, restoreCache, refreshKey, selectedSemester, endpoint]);

  const handleSemesterChange = (value: string) => {
    setSelectedSemester(value);
    const semKey = `${endpoint}:${value}:${JSON.stringify(extraParams || {})}`;
    const cached = cache.get(semKey);
    if (cached) {
      setData(cached);
    } else {
      fetchData(value);
    }
  };

  const handleFormFieldChange = (name: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const { cookies, authorizedID, csrf } = credsRef.current;
      const parsedResult = toGenericApiResponse(
        await api(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: { cookies, authorizedID, csrf, formData: formValues },
        }),
      );
      if (parsedResult?.success === false) {
        setSubmitResult({ error: parsedResult.error || parsedResult.message || "Submission failed" });
      } else {
        setSubmitResult(parsedResult);
        setFormValues({});
      }
    } catch (err: unknown) {
      setSubmitResult({ error: err instanceof Error ? err.message : "Network error" });
    } finally {
      setSubmitting(false);
    }
  };

  const semesterOptions = data?.selectOptions
    ? Object.entries(data.selectOptions).find(([key, val]) =>
        val.some((o) => o.value && (o.text?.toLowerCase().includes("sem") || key.toLowerCase().includes("sem"))),
      )
    : undefined;

  const hasSemestersResponse = data?.semesters !== undefined;
  const semestersKeys = data?.semesters ? Object.keys(data.semesters) : [];

  const renderMessages = (msgs: ApiMessages | undefined) => {
    if (!msgs) return null;
    const { warning, error: msgError, success } = msgs;
    return (
      <>
        {warning && <div className="warning-banner mb-5" dangerouslySetInnerHTML={{ __html: warning }} />}
        {msgError && <ErrorDisplay message={msgError} />}
        {success && <div className="success-banner mb-5" dangerouslySetInnerHTML={{ __html: success }} />}
      </>
    );
  };

  const renderTables = (tables: ApiTable[] | undefined) => {
    if (!tables || tables.length === 0) return null;
    return tables.map((table, idx) => {
      const hasRows = table.headers?.length > 0 && table.rows?.length > 0;
      return (
        <div key={idx} className="solid-card mb-5">
          <div className="p-5">
            {table.caption && (
              <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">{table.caption}</h4>
            )}
            {hasRows ? (
              (() => {
                const expanded = expandedTables.has(idx);
                const rows = expanded ? table.rows : table.rows.slice(0, ROW_WINDOW);
                const hidden = table.rows.length - rows.length;
                return (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-border-muted">
                            {table.headers.map((h: string, i: number) => (
                              <th
                                key={i}
                                className="text-left py-2 px-2 text-xs font-semibold text-text-muted uppercase tracking-wider whitespace-nowrap"
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, ri) => (
                            <tr
                              key={ri}
                              className="border-b border-border-muted last:border-0 hover:bg-surface-secondary/40 transition-colors"
                            >
                              {table.headers.map((h: string, ci: number) => (
                                <td key={ci} className="py-2.5 px-2 text-text-primary break-words min-w-0">
                                  {Array.isArray(row)
                                    ? String(row[ci] ?? "")
                                    : typeof row === "object" && row !== null
                                      ? String(row[h] ?? row[String(ci)] ?? "")
                                      : ""}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {hidden > 0 && (
                      <button
                        onClick={() => toggleExpandTable(idx)}
                        className="mt-3 w-full inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-border-muted bg-surface/70 px-4 py-2.5 text-xs font-bold text-text-muted hover:bg-surface-secondary/60 active:bg-surface-secondary transition-colors cursor-pointer"
                      >
                        {expanded ? "Show fewer rows" : `Show ${hidden.toLocaleString()} more rows`}
                      </button>
                    )}
                  </>
                );
              })()
            ) : (
              <EmptyState title="No data available" className="py-4" />
            )}
          </div>
        </div>
      );
    });
  };

  const renderKeyValues = (kv: Record<string, string | number> | undefined) => {
    if (!kv || Object.keys(kv).length === 0) return null;
    const entries = Object.entries(kv).filter(([k]) => !k.toLowerCase().includes("semester"));
    if (entries.length === 0) return null;
    return (
      <div className="solid-card mb-5">
        <div className="p-5">
          <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">Details</h4>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {entries.map(([key, val]) => (
              <Field key={key} label={key} value={String(val)} />
            ))}
          </div>
        </div>
      </div>
    );
  };

  const semesterHasContent = (semData: GenericApiResponse) => {
    if (semData.error) return true;
    return (
      (semData.tables?.length ?? 0) > 0 ||
      Object.keys(semData.keyValuePairs || {}).length > 0 ||
      !!semData.formFields ||
      (semData.selectOptions && Object.values(semData.selectOptions).some((v) => Array.isArray(v) && v.length > 0)) ||
      (semData.cascadingOptions && Object.keys(semData.cascadingOptions).length > 0)
    );
  };

  const renderSingleSemester = (semData: GenericApiResponse, semName: string) => {
    const hasContent = semesterHasContent(semData);
    const semSelectOptions = semData?.selectOptions
      ? Object.entries(semData.selectOptions).filter(
          ([key, val]) => Array.isArray(val) && val.length > 0 && !key.toLowerCase().includes("sem"),
        )
      : [];
    return (
      <div className="solid-card mb-5" key={semName}>
        <div className="p-5">
          <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">{semName}</h4>
          {renderMessages(semData.messages)}
          {hasContent ? (
            <>
              {renderKeyValues(semData.keyValuePairs)}
              {renderTables(semData.tables)}
              {semData.formFields && Object.keys(semData.formFields).length > 0 && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-4">
                  {Object.entries(semData.formFields).map(([key, field]) => (
                    <Field
                      key={key}
                      label={typeof field === "string" ? key : field.label || key}
                      value={typeof field === "string" ? field : field.value || ""}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <EmptyState title="No data available" className="py-4" />
          )}
          {semSelectOptions.length > 0 && (
            <div className="space-y-3 mt-4">
              <h5 className="text-xs font-semibold text-text-muted uppercase tracking-wider">Available Options</h5>
              {semSelectOptions.map(([key, options]) => (
                <div key={key}>
                  <p className="text-xs font-medium text-text-muted mb-1.5 capitalize">{key.replace(/-/g, " ")}</p>
                  <div className="flex flex-wrap gap-2">
                    {options.map((opt, i) => (
                      <span
                        key={i}
                        className="px-3 py-1.5 rounded-lg bg-surface-secondary text-xs font-medium text-text-muted"
                      >
                        {opt.text}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {semData?.cascadingOptions && Object.keys(semData.cascadingOptions).length > 0 && (
            <div className="space-y-4 mt-5 pt-4 border-t border-border-muted/60">
              <h5 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                Available Minor / Honour Combinations
              </h5>
              {Object.entries(semData.cascadingOptions).map(([fieldName, fieldData]) => (
                <div key={fieldName} className="space-y-2">
                  <p className="text-xs font-semibold text-text-muted capitalize">{fieldName.replace(/-/g, " ")}</p>
                  <div className="space-y-2 ml-2">
                    {(fieldData.options || []).map((opt, i) => (
                      <div key={i} className="bg-surface-secondary/50 rounded-lg p-3">
                        <p className="text-sm font-medium text-text-primary">{opt.text}</p>
                        {fieldData.children?.[opt.text]?.selectOptions &&
                          Object.entries(fieldData.children[opt.text].selectOptions!).map(([childField, childOpts]) => (
                            <div key={childField} className="mt-2 ml-2">
                              <p className="text-xs font-medium text-text-muted uppercase tracking-wider mb-1">
                                {childField.replace(/-/g, " ")}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {childOpts.map((co, ci) => (
                                  <span
                                    key={ci}
                                    className="px-2.5 py-1 rounded-md bg-surface text-xs text-text-muted border border-border-muted"
                                  >
                                    {co.text}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        {fieldData.children?.[opt.text]?.tables && fieldData.children[opt.text].tables.length > 0 && (
                          <div className="mt-2">{renderTables(fieldData.children[opt.text].tables)}</div>
                        )}
                        {fieldData.children?.[opt.text]?.error && (
                          <p className="text-xs text-red-500 mt-1 ml-2">{fieldData.children[opt.text].error}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-48 rounded-lg" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <h3 className="text-xl font-bold text-text-heading mb-4">{title}</h3>
        <div className="solid-card mb-5">
          <ErrorDisplay message={error} />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const allSelectOptions = data?.selectOptions
    ? Object.entries(data.selectOptions).filter(
        ([key, val]) => Array.isArray(val) && val.length > 0 && !key.toLowerCase().includes("sem"),
      )
    : [];

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold text-text-heading">{title}</h3>

      {hasSemestersResponse ? (
        semestersKeys.length > 0 ? (
          Object.entries(data.semesters!)
            .filter(([, semData]) => semesterHasContent(semData))
            .map(([semName, semData]) => {
              if (semData.error) {
                return (
                  <div className="solid-card mb-5" key={semName}>
                    <div className="p-5">
                      <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">{semName}</h4>
                      <p className="error-banner">{semData.error}</p>
                    </div>
                  </div>
                );
              }
              return renderSingleSemester(semData, semName);
            })
        ) : (
          <div className="solid-card mb-5">
            <EmptyState icon={<Inbox className="w-10 h-10" />} title="No data found" className="py-12" />
          </div>
        )
      ) : (
        <>
          {renderMessages(data.messages)}

          {semesterOptions && (
            <div className="solid-card mb-5">
              <div className="p-4">
                <label className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 block">
                  Select Semester
                </label>
                <div className="relative">
                  <SelectField
                    value={selectedSemester}
                    onChange={(val) => handleSemesterChange(val)}
                    options={[
                      { value: "", label: "-- Select --" },
                      ...semesterOptions[1].map((opt) => ({
                        value: opt.value,
                        label: opt.text,
                      })),
                    ]}
                    searchable
                    stacked
                    role="group"
                    aria-label="Semester"
                  />
                </div>
              </div>
            </div>
          )}

          {loading && <LoadingSpinner size="lg" className="py-8" />}

          {!loading && (
            <>
              {renderKeyValues(data.keyValuePairs)}
              {renderTables(data.tables)}
              {allSelectOptions.length > 0 && (
                <div className="solid-card mb-5">
                  <div className="p-5">
                    <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">
                      Available Options
                    </h4>
                    <div className="space-y-3">
                      {allSelectOptions.map(([key, options]) => (
                        <div key={key}>
                          <p className="text-xs font-medium text-text-muted mb-1.5 capitalize">
                            {key.replace(/-/g, " ")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {options.map((opt, i) => (
                              <span
                                key={i}
                                className="px-3 py-1.5 rounded-lg bg-surface-secondary text-xs font-medium text-text-muted"
                              >
                                {opt.text}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
              {data.formFields &&
                Object.keys(data.formFields).length > 0 &&
                (writable ? (
                  <div className="solid-card mb-5">
                    <form onSubmit={handleSubmit} className="p-5 space-y-4">
                      <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">
                        Submit Form
                      </h4>
                      {submitResult?.messages?.success && (
                        <div className="success-banner">{submitResult.messages.success}</div>
                      )}
                      {submitResult?.messages?.error && (
                        <div className="error-banner">{submitResult.messages.error}</div>
                      )}
                      {submitResult?.error && <div className="error-banner">{submitResult.error}</div>}
                      {Object.entries(data.formFields).map(([key, val]) => (
                        <div key={key}>
                          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-1.5 block">
                            {key.replace(/-/g, " ")}
                          </label>
                          <input
                            name={key}
                            defaultValue={typeof val === "string" ? val : val.value || ""}
                            onChange={(e) => handleFormFieldChange(key, e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-surface border border-border-muted text-text-primary text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>
                      ))}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send className="w-4 h-4" />
                        {submitting ? "Submitting..." : "Submit"}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="solid-card mb-5">
                    <div className="p-5">
                      <h4 className="text-sm font-semibold text-text-muted uppercase tracking-wider mb-4">Details</h4>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                        {Object.entries(data.formFields).map(([key, field]) => (
                          <Field
                            key={key}
                            label={typeof field === "string" ? key : field.label || key}
                            value={typeof field === "string" ? field : field.value || ""}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              {!allSelectOptions.length &&
                !data.tables?.length &&
                !Object.keys(data.keyValuePairs || {}).length &&
                !data.formFields &&
                !data.messages && (
                  <div className="solid-card mb-5">
                    <EmptyState icon={<Inbox className="w-10 h-10" />} title="No data found" className="py-12" />
                  </div>
                )}
            </>
          )}
        </>
      )}
    </div>
  );
}
