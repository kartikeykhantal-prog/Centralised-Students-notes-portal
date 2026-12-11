
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { StatusMessage } from "../components/StatusMessage";
import { SubjectChat } from "../components/SubjectChat";
import AssignmentSection from "../components/AssignmentSection";
import "./SubjectPage.css";

export const SubjectPage = ({ isAdmin, user }) => {
  const { subjectId } = useParams();

  const [subject, setSubject] = useState(null);
  const [files, setFiles] = useState([]);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileTitles, setFileTitles] = useState({});
  const [moduleNumber, setModuleNumber] = useState("1");
  const [materialType, setMaterialType] = useState("note");
  const [activeMaterialType, setActiveMaterialType] = useState("note");

  const [state, setState] = useState({
    loading: true,
    submitting: false,
    error: "",
    message: ""
  });

  const [teacherCanUpload, setTeacherCanUpload] = useState(false);
  const inputRef = useRef(null);

  const materialSections = [
    { id: "note", label: "Notes", empty: "No notes uploaded yet." },
    { id: "pyq", label: "PYQs", empty: "No previous year question papers uploaded yet." },
    { id: "question_bank", label: "Question Bank", empty: "No question bank files uploaded yet." }
  ];

  const visibleFiles = files.filter(
    (file) => (file.materialType || "note") === activeMaterialType
  );

  const selectedSection =
    materialSections.find((section) => section.id === activeMaterialType) ||
    materialSections[0];

  const getFileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

  const getSuggestedTitle = (file) => file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

  const groupedFiles = visibleFiles.reduce((groups, file) => {
    const key = String(file.moduleNumber || "other");
    if (!groups[key]) groups[key] = [];
    groups[key].push(file);
    return groups;
  }, {});

  const moduleGroups = Object.entries(groupedFiles).sort(([a], [b]) => {
    if (a === "other") return 1;
    if (b === "other") return -1;
    return Number(a) - Number(b);
  });

  const selectedSize = selectedFiles.reduce(
    (total, file) => total + file.size,
    0
  );

  const canUpload = isAdmin || (
    user?.role === "teacher" && teacherCanUpload
  );

  const formatFileSize = (bytes) => {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const addSelectedFiles = (fileList) => {
    const newFiles = Array.from(fileList || []);
    if (!newFiles.length) return;

    setSelectedFiles((currentFiles) => {
      const existingFiles = new Set(currentFiles.map(getFileKey));
      const uniqueNewFiles = newFiles.filter(
        (file) => !existingFiles.has(getFileKey(file))
      );
      return [...currentFiles, ...uniqueNewFiles];
    });

    setFileTitles((current) => ({
      ...current,
      ...Object.fromEntries(newFiles.map((file) => [
        getFileKey(file),
        current[getFileKey(file)] || getSuggestedTitle(file)
      ]))
    }));

    setState((current) => ({
      ...current,
      error: "",
      message: ""
    }));
  };

  const handleFileDrop = (event) => {
    event.preventDefault();
    addSelectedFiles(event.dataTransfer.files);
  };

  const removeSelectedFile = (fileToRemove) => {
    setSelectedFiles((currentFiles) =>
      currentFiles.filter((file) => file !== fileToRemove)
    );
    setFileTitles((current) => {
      const next = { ...current };
      delete next[getFileKey(fileToRemove)];
      return next;
    });
  };

  const loadFiles = async () => {
    const data = await api.listFiles(subjectId);
    setFiles(data);
  };

  useEffect(() => {
    let active = true;

    setSubject(null);
    setFiles([]);
    setTeacherCanUpload(false);

    setState({
      loading: true,
      submitting: false,
      error: "",
      message: ""
    });

    const loadData = async () => {
      try {
        const [academicResponse, filesResponse] = await Promise.all([
          api.getSemesters(),
          api.listFiles(subjectId)
        ]);

        const semesters = academicResponse.data || [];

        const foundSubject = semesters
          .flatMap((semester) => semester.subjects || [])
          .find(
            (item) =>
              String(item.subjectId || item.id) === String(subjectId)
          );

        if (!foundSubject) {
          throw new Error(
            "Subject not found or you are not assigned to this subject."
          );
        }

        if (active) {
          setSubject({
            ...foundSubject,
            id: foundSubject.subjectId || foundSubject.id
          });

          setFiles(filesResponse || []);

          setTeacherCanUpload(user?.role === "teacher");
        }
      } catch (error) {
        if (active) {
          setState((current) => ({
            ...current,
            error: error.message
          }));
        }
      } finally {
        if (active) {
          setState((current) => ({
            ...current,
            loading: false
          }));
        }
      }
    };

    loadData();

    return () => {
      active = false;
    };
  }, [subjectId, user?.role]);

  if (state.loading) {
    return <StatusMessage message="Loading subject..." />;
  }

  if (!subject) {
    return (
      <StatusMessage
        error={state.error || "Subject not found"}
      />
    );
  }

  const upload = async (event) => {
    event.preventDefault();

    if (!canUpload) {
      setState((current) => ({
        ...current,
        error: "You are not authorized to upload to this subject."
      }));
      return;
    }

    if (!selectedFiles.length) {
      setState((current) => ({
        ...current,
        error: "Please select at least one file."
      }));
      return;
    }

    const formData = new FormData();

    selectedFiles.forEach((file) => {
      formData.append("file", file);
    });

    formData.append("moduleNumber", moduleNumber);
    formData.append("materialType", materialType);
    formData.append("displayTitles", JSON.stringify(
      selectedFiles.map((file) => fileTitles[getFileKey(file)] || "")
    ));

    setState({
      loading: false,
      submitting: true,
      error: "",
      message: ""
    });

    try {
      const response = await api.uploadFiles(subjectId, formData);
      await loadFiles();
      setSelectedFiles([]);
      setFileTitles({});

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      setState({
        loading: false,
        submitting: false,
        error: "",
        message: response.message
      });
    } catch (error) {
      setState({
        loading: false,
        submitting: false,
        error: error.message,
        message: ""
      });
    }
  };

  const remove = async (file) => {
    const canDeleteThisFile = isAdmin || (
      user?.role === "teacher" && file.isOwner
    );

    if (!canDeleteThisFile) return;
    if (!window.confirm("Delete this file?")) return;

    try {
      const response = await api.deleteFile(subjectId, file.id);

      setFiles((current) =>
        current.filter((currentFile) => currentFile.id !== file.id)
      );

      setState((current) => ({
        ...current,
        error: "",
        message: response.message
      }));
    } catch (error) {
      setState((current) => ({
        ...current,
        error: error.message,
        message: ""
      }));
    }
  };

  return (
    <section className="subject-page">
      <div className="subject-heading">
        <p className="eyebrow">
          {(subject.subjectId || subject.id).toUpperCase()}
        </p>
        <h1>{subject.title}</h1>
      </div>

      {canUpload && (
        <form className="upload-card" onSubmit={upload}>
          <div className="upload-heading">
            <div>
              <p className="eyebrow">
                {isAdmin ? "ADMIN TOOL" : "TEACHER TOOL"}
              </p>
              <h2>Add study files</h2>
              <p className="upload-hint">
                Upload PDFs, images, or documents to Cloudinary.
              </p>
            </div>

            <span className="upload-limit">
              Server-configured size limit
            </span>
          </div>

          <div className="upload-metadata">
            <label>
              Module
              <select
                value={moduleNumber}
                onChange={(event) =>
                  setModuleNumber(event.target.value)
                }
              >
                {[1, 2, 3, 4, 5].map((module) => (
                  <option key={module} value={module}>
                    Module {module}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Material type
              <select
                value={materialType}
                onChange={(event) =>
                  setMaterialType(event.target.value)
                }
              >
                <option value="note">Notes</option>
                <option value="question_bank">Question Bank</option>
                <option value="pyq">Previous Year Questions (PYQ)</option>
              </select>
            </label>
          </div>

          <label
            className="file-picker"
            htmlFor="note-files"
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleFileDrop}
          >
            <span className="file-picker-icon" aria-hidden="true">+</span>
            <span>
              <strong>Choose multiple files</strong>
              <small>Click to browse or drag files here</small>
            </span>
          </label>

          <input
            className="visually-hidden"
            ref={inputRef}
            id="note-files"
            type="file"
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
            multiple
            onChange={(event) => {
              addSelectedFiles(event.target.files);
              event.target.value = "";
            }}
          />

          {selectedFiles.length > 0 && (
            <div className="selected-files" aria-live="polite">
              <div className="selected-files-heading">
                <strong>
                  {selectedFiles.length} file
                  {selectedFiles.length === 1 ? "" : "s"} selected
                </strong>
                <span>{formatFileSize(selectedSize)}</span>
              </div>

              {selectedFiles.map((file) => (
                <div className="selected-file-editor" key={getFileKey(file)}>
                  <div className="selected-file-editor-heading">
                    <span className="selected-file-source" title={file.name}>{file.name}</span>
                    <button type="button" onClick={() => removeSelectedFile(file)} aria-label={`Remove ${file.name}`}>
                      Remove
                    </button>
                  </div>
                  <label className="material-title-field">
                    Student-facing title
                    <input
                      type="text"
                      value={fileTitles[getFileKey(file)] || ""}
                      maxLength={100}
                      required
                      placeholder="e.g. Introduction and key concepts"
                      onChange={(event) => setFileTitles((current) => ({
                        ...current,
                        [getFileKey(file)]: event.target.value
                      }))}
                    />
                  </label>
                </div>
              ))}
            </div>
          )}

          <button
            className="primary-button upload-submit"
            type="submit"
            disabled={state.submitting || selectedFiles.length === 0}
          >
            {state.submitting
              ? "Uploading to Cloudinary..."
              : "Upload files"}
          </button>
        </form>
      )}

      <StatusMessage error={state.error} message={state.message} />

      <section className="study-materials-section">
        <div className="study-materials-heading">
          <div>
            <p className="eyebrow">STUDY LIBRARY</p>
            <h2>Access study materials</h2>
            <p>Choose a category to view the files uploaded for this subject.</p>
          </div>
          <span className="study-material-count">
            {state.loading
              ? "Loading..."
              : `${files.length} total file${files.length === 1 ? "" : "s"}`}
          </span>
        </div>

        <div className="material-category-tabs" role="tablist" aria-label="Study material categories">
          {materialSections.map((section) => {
            const count = files.filter(
              (file) => (file.materialType || "note") === section.id
            ).length;

            return (
              <button
                key={section.id}
                id={`material-tab-${section.id}`}
                type="button"
                role="tab"
                aria-selected={activeMaterialType === section.id}
                aria-controls="study-material-files"
                className={activeMaterialType === section.id ? "active" : ""}
                onClick={() => setActiveMaterialType(section.id)}
              >
                <span>{section.label}</span>
                <span className="material-tab-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="study-materials-list" id="study-material-files" role="tabpanel" aria-labelledby={`material-tab-${activeMaterialType}`}>
          <div className="study-material-list-heading">
            <h3>{selectedSection.label}</h3>
            <span>{visibleFiles.length} file{visibleFiles.length === 1 ? "" : "s"}</span>
          </div>

          {!state.loading && visibleFiles.length === 0 && (
            <p className="empty-state">
              {selectedSection.empty}
            </p>
          )}

          <div className="module-material-groups">
            {moduleGroups.map(([moduleKey, groupFiles]) => (
              <details className="module-material-group" key={moduleKey}>
                <summary className="module-material-summary">
                  <span className="module-material-summary-copy">
                    <strong>{moduleKey === "other" ? "Other materials" : `Module ${moduleKey}`}</strong>
                    <small>{selectedSection.label}</small>
                  </span>
                  <span className="module-material-summary-meta">
                    {groupFiles.length} file{groupFiles.length === 1 ? "" : "s"}
                    <span className="module-material-chevron" aria-hidden="true">⌄</span>
                  </span>
                </summary>
                <div className="file-grid module-material-files">
                  {groupFiles.map((file, index) => (
                    <article className="note-file-card" key={file.id}>
                      <div className="note-file-icon" aria-hidden="true">📄</div>
                      <div className="note-file-details">
                        <a className="file-link" href={file.url} target="_blank" rel="noreferrer">
                          {file.displayTitle || `Study material ${index + 1}`}
                        </a>
                        <small className="note-uploader">
                          Uploaded by: {file.uploadedByName || "Unknown uploader"}
                        </small>
                        {file.uploadDate && (
                          <small className="note-upload-date">
                            {new Date(file.uploadDate).toLocaleDateString()}
                          </small>
                        )}
                      </div>
                      <div className="note-file-actions">
                        <a className="download-button" href={file.url} target="_blank" rel="noreferrer">Open</a>
                        {(isAdmin || (user?.role === "teacher" && file.isOwner)) && (
                          <button className="delete-button" type="button" onClick={() => remove(file)}>Delete</button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </details>
            ))}
          </div>          </div>
        </div>
      </section>

      <AssignmentSection subjectId={subjectId} user={user} isAdmin={isAdmin} />
      <SubjectChat subject={subject} />
    </section>
  );
};
