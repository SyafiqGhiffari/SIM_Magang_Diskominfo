import { useRef, useState } from "react";
import { UploadCloud, Eye, Trash2, FileText, Image as ImageIcon, CheckCircle2, RefreshCw } from "lucide-react";
import { toastError } from "../../../utils/swal";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

const DraftDocUploadCard = ({
  dk,
  txt,
  sub,
  docKey,
  title,
  desc,
  note,
  wajib = false,
  isImage = false,
  file,
  existingPath = "",
  removed = false,
  onSelectFile,
  onClearFile,
  onPreview,
}) => {
  const inputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const hasExisting = Boolean(existingPath) && !removed && !file;
  const hasAny = Boolean(file) || hasExisting;
  const accept = isImage ? "image/jpeg,image/jpg,image/png" : "application/pdf";
  const acceptLabel = isImage ? "JPG/JPEG/PNG" : "PDF";

  const validateAndPick = (picked) => {
    if (!picked) return;
    if (isImage) {
      const allowed = ["image/jpeg", "image/jpg", "image/png"];
      if (!allowed.includes(picked.type)) {
        toastError("Format foto harus JPG, JPEG, atau PNG.");
        return;
      }
    } else if (picked.type !== "application/pdf") {
      toastError("File harus berupa PDF.");
      return;
    }
    if (picked.size > MAX_FILE_SIZE) {
      toastError("Ukuran file maksimal 2 MB.");
      return;
    }
    onSelectFile(picked);
  };

  const handleInputChange = (e) => {
    const picked = e.target.files?.[0];
    validateAndPick(picked);
    if (e.target.value !== undefined) e.target.value = "";
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const dropped = e.dataTransfer?.files?.[0];
    if (dropped) validateAndPick(dropped);
  };

  return (
    <div
      className={`rounded-2xl border p-4 transition-all duration-200 flex flex-col justify-between ${
        hasAny
          ? dk
            ? "border-emerald-500/35 bg-emerald-500/[0.04]"
            : "border-emerald-200 bg-emerald-50/40"
          : dk
          ? "border-white/10 bg-white/[0.02]"
          : "border-slate-200/80 bg-white"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${
                hasAny
                  ? dk
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-emerald-100 text-emerald-700"
                  : dk
                  ? "bg-white/10 text-sky-400"
                  : "bg-sky-50 text-[#004F9F]"
              }`}
            >
              {isImage ? <ImageIcon className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h5 className={`text-xs font-extrabold leading-snug ${txt}`}>{title}</h5>
                <span
                  className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full ${
                    wajib
                      ? dk
                        ? "bg-red-500/15 text-red-400"
                        : "bg-red-50 text-red-600"
                      : dk
                      ? "bg-white/10 text-slate-400"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {wajib ? "Wajib" : "Opsional"}
                </span>
              </div>
              <p className={`text-[11px] mt-1 leading-relaxed ${sub}`}>{desc}</p>
            </div>
          </div>
        </div>

        {note && (
          <p className={`mt-2.5 rounded-lg px-2.5 py-1.5 text-[10px] leading-relaxed ${dk ? "bg-[#00A5EC]/10 text-[#7ec9ec]" : "bg-sky-50 text-[#004F9F]"}`}>
            {note}
          </p>
        )}
      </div>

      <div className="mt-3.5">
        <input
          ref={inputRef}
          type="file"
          data-doc={docKey}
          accept={accept}
          onChange={handleInputChange}
          className="hidden"
        />

        {hasAny ? (
          <div
            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
              dk ? "border-emerald-500/25 bg-black/20" : "border-emerald-200 bg-white"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <p className={`text-[11px] font-bold truncate ${txt}`}>
                  {file ? file.name : `${title} (Tersimpan di draf)`}
                </p>
                <p className={`text-[10px] ${sub}`}>
                  {file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "Sudah diunggah · siap diajukan"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onPreview && (
                <button
                  type="button"
                  onClick={() => onPreview({ file, existingPath: hasExisting ? existingPath : "", title, isImage, docKey })}
                  title="Pratinjau Dokumen"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    dk ? "text-sky-400 hover:bg-white/10" : "text-[#004F9F] hover:bg-sky-50"
                  }`}
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                title="Ganti File"
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  dk ? "text-slate-300 hover:bg-white/10" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              {(!wajib || file) && (
                <button
                  type="button"
                  onClick={onClearFile}
                  title="Hapus File"
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    dk ? "text-red-400 hover:bg-red-500/15" : "text-red-500 hover:bg-red-50"
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`w-full rounded-xl border-2 border-dashed px-3 py-4 text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
              isDragOver
                ? "border-[#00A5EC] bg-[#00A5EC]/10"
                : dk
                ? "border-white/15 hover:border-[#00A5EC]/60 hover:bg-white/[0.03]"
                : "border-slate-200 hover:border-[#004F9F]/50 hover:bg-sky-50/40"
            }`}
          >
            <UploadCloud className={`w-5 h-5 ${dk ? "text-sky-400" : "text-[#004F9F]"}`} />
            <span className={`text-[11px] font-bold ${txt}`}>Pilih atau seret file {acceptLabel}</span>
            <span className={`text-[10px] ${sub}`}>Maksimal 2 MB</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DraftDocUploadCard;
