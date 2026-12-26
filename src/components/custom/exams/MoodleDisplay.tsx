import { useState } from "react";
import { RefreshCcw, CheckCircle, AlertCircle, Clock, Eye, EyeOff, Undo2, LogOut } from "lucide-react";
import FetchButton from "../shared/FetchButton";
import EmptyState from "../shared/EmptyState";
import { setTypedStorageItem } from "@/lib/storage";
import { normalizeCourse } from "@/lib/courseNormalizer";

export default function MoodleDisplay({ moodleData, handleFetchMoodle, setMoodleData, IDs }) {
  const [showHidden, setShowHidden] = useState(false);

  if (!moodleData || moodleData.length === 0) {
    return (
      <div className="text-xl mb-4 text-center text-text-heading">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
          {/* Mobile View: Inline Center */}
          <h1 className="md:hidden font-bold">
            Moodle/LMS Data
            <FetchButton
              onClick={() => handleFetchMoodle()}
              size="sm"
              icon={<RefreshCcw className="w-4 h-4" />}
              className="ml-2 align-middle"
            />
          </h1>

          {/* Desktop View: Left Aligned Heading + Right Aligned Button */}
          <h1 className="hidden md:block text-2xl font-bold text-left">Moodle/LMS Data</h1>
          <div className="hidden md:flex items-center justify-end">
            <FetchButton onClick={() => handleFetchMoodle()} icon={<RefreshCcw className="w-4 h-4" />}>
              <span className="text-sm">Reload</span>
            </FetchButton>
          </div>
        </div>
        <EmptyState
          title="Nothing here yet? Try refreshing."
          action={<MoodleUserPassForm handleFetchMoodle={handleFetchMoodle} IDs={IDs} />}
          className="py-4"
        />
      </div>
    );
  }
  const sortedData = [...moodleData].sort((a, b) => new Date(b.due).getTime() - new Date(a.due).getTime());

  const visibleAssignments = sortedData.filter((item) => showHidden || !item.hidden);

  const hiddenCount = sortedData.filter((item) => item.hidden).length;

  const setHiddenState = (url, hidden) => {
    setMoodleData((prev) => {
      const updated = prev.map((item) => (item.url === url ? { ...item, hidden } : item));

      setTypedStorageItem("moodleData", updated);
      return updated;
    });
  };

  const LogOutMoodle = () => {
    setTypedStorageItem("IDs", { ...IDs, MoodleUsername: "", MoodlePassword: "" });
    window.location.reload();
  };

  return (
    <div className="mt-6 p-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
        {/* Mobile View: Inline Center */}
        <h1 className="md:hidden text-xl font-bold text-center text-text-heading">
          Moodle Upcoming Exams / Assignments
          <FetchButton
            onClick={() => handleFetchMoodle()}
            size="sm"
            icon={<RefreshCcw size={16} />}
            className="ml-2 align-middle"
          />
        </h1>

        {/* Desktop View: Left Aligned Heading + Right Aligned Button */}
        <h1 className="hidden md:block text-2xl lg:text-3xl font-bold text-left text-text-heading">
          Moodle Upcoming Exams / Assignments
        </h1>
        <div className="hidden md:flex items-center justify-end">
          <FetchButton onClick={() => handleFetchMoodle()} icon={<RefreshCcw size={16} />}>
            <span className="text-sm">Reload</span>
          </FetchButton>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleAssignments.map((item, idx) => {
          const isOverdue = !item.done && new Date(item.due) < new Date();
          const [, courseName, assignmentName] = item.name.split("/");
          const norm = courseName ? normalizeCourse({ title: courseName, code: courseName }) : null;
          const displayCourse = norm?.title || courseName || "Course";

          return (
            <div
              key={idx}
              className="p-4 rounded-lg shadow bg-white dark:bg-black
                                       dark:outline dark:outline-1 
                                       hover:shadow-md transition cursor-pointer"
            >
              <a href={item.url} target="_blank" rel="noopener noreferrer">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-text-heading">
                    {displayCourse} - {assignmentName}
                  </h2>

                  {item.done ? (
                    <CheckCircle className="w-5 h-5 text-success-foreground flex-shrink-0" />
                  ) : isOverdue ? (
                    <AlertCircle className="w-5 h-5 text-danger-foreground flex-shrink-0" />
                  ) : (
                    <Clock className="w-5 h-5 text-warning-foreground flex-shrink-0" />
                  )}
                </div>

                <p className="mt-2 text-sm text-text-primary">
                  <strong>Teacher:</strong> {item.teachers?.[0] ?? "Unknown"}
                </p>
                <p className="mt-2 text-sm text-text-primary">
                  <strong>Due:</strong> {item.due}
                </p>
              </a>

              <div className="mt-3 flex items-center justify-between">
                <span
                  className={`px-3 py-1 rounded-[10px] text-xs ${
                    item.done
                      ? "bg-success-surface text-success-foreground"
                      : isOverdue
                        ? "bg-danger-surface text-danger-foreground"
                        : "bg-secondary text-text-primary"
                  } min-h-9`}
                >
                  {item.done ? "Completed" : isOverdue ? "Overdue" : "Pending"}
                </span>

                {!item.hidden ? (
                  <button
                    onClick={() => setHiddenState(item.url, true)}
                    className="text-xs text-text-muted hover:text-danger-foreground"
                  >
                    Not yours? Hide it
                  </button>
                ) : (
                  <button
                    onClick={() => setHiddenState(item.url, false)}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary"
                  >
                    <Undo2 size={14} />
                    Unhide
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {hiddenCount > 0 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm text-text-primary">
          <span>{hiddenCount} hidden assignments</span>
          <button
            onClick={() => setShowHidden(!showHidden)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-surface-tertiary hover:bg-surface-tertiary transition"
          >
            {showHidden ? <EyeOff size={14} /> : <Eye size={14} />}
            {showHidden ? "Hide hidden" : "Show hidden"}
          </button>
        </div>
      )}
      <div className="mt-6 flex items-center justify-center gap-3 text-sm text-text-primary">
        <button
          onClick={LogOutMoodle}
          className="w-full max-w-md px-4 py-2 rounded-lg font-medium flex items-center justify-center bg-coral hover:bg-coral text-white transition-colors"
        >
          <LogOut className="w-4 h-4 mr-1" />
          Log Out Moodle
        </button>
      </div>
    </div>
  );
}

export function MoodleUserPassForm({ handleFetchMoodle, IDs }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();

    if (!username || !password) return;
    await handleFetchMoodle(username, password);
    setTypedStorageItem("IDs", { ...IDs, MoodleUsername: username, MoodlePassword: password });
    window.location.reload();
  }

  return (
    <div className="flex flex-col items-center justify-center gap-6 p-6 text-center">
      <h2 className="text-xl font-semibold text-text-primary">Enter Moodle Credentials</h2>

      <form onSubmit={handleSubmit} className="flex flex-col w-full max-w-sm gap-4">
        <div className="flex flex-col text-left">
          <label className="text-sm font-medium text-text-primary mb-1">Username (Registration No.)</label>
          <input
            className="px-4 py-2 rounded-lg border border-border-ink bg-white text-text-heading 
                          
                        focus:outline-none focus:ring-2 focus-visible:ring-ring transition"
            placeholder="Enter Moodle username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <div className="flex flex-col text-left">
          <label className="text-sm font-medium text-text-primary mb-1">Password</label>
          <input
            type="password"
            className="px-4 py-2 rounded-lg border border-border-ink bg-white text-text-heading 
                          
                        focus:outline-none focus:ring-2 focus-visible:ring-ring transition"
            placeholder="Enter Moodle password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          className="min-h-11 rounded-[10px] border-2 border-border-ink bg-primary px-6 font-mono text-sm font-bold uppercase tracking-[0.06em] text-primary-foreground shadow-brutal-sm brutal-press"
        >
          Continue
        </button>
      </form>
    </div>
  );
}
