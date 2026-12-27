import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Link } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { changeCareer, displayPhone, fetchCareers } from "@/features/careers/api/careers.api";
import type { Career, CareerChange } from "@/features/careers/types/careers.types";
import { AdminSelect } from "../../components/shared/AdminSelect";
import { AdminToast } from "../../components/shared/AdminToast";
import { AccountDialog } from "../../components/shared/AccountDialog";

function CareerEditor({
  job,
  nextOrder,
  busy,
  error,
  close,
  submit,
}: {
  job: Career | null;
  nextOrder: number;
  busy: boolean;
  error: string;
  close: () => void;
  submit: (change: CareerChange) => void;
}) {
  const [sections, setSections] = useState(() =>
    (
      job?.sections ?? [
        { title: "Công việc", items: [] },
        { title: "Yêu cầu", items: [] },
      ]
    ).map((s, i) => ({ ...s, key: String(i) })),
  );
  const [validation, setValidation] = useState("");
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const input = {
      title: read("title"),
      note: read("note"),
      phone: read("phone").replace(/[ .-]/g, ""),
      sortOrder: Number(read("sortOrder")),
      isActive: form.has("isActive"),
      sections: sections.map((s) => ({
        title: read("title-" + s.key),
        items: read("items-" + s.key)
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      })),
    };
    if (!input.title || input.sections.some((s) => !s.title || !s.items.length))
      return setValidation(
        "Nhập tên vị trí, tiêu đề và nội dung của từng mục.",
      );
    if (!/^\+?[0-9]{9,15}$/.test(input.phone))
      return setValidation("Số liên hệ cần có từ 9 đến 15 chữ số.");
    if (
      input.sections.some(
        (s) => s.items.length > 30 || s.items.some((t) => t.length > 500),
      )
    )
      return setValidation(
        "Mỗi mục tối đa 30 dòng, mỗi dòng tối đa 500 ký tự.",
      );
    setValidation("");
    submit(
      job ? { action: "edit", id: job.id, input } : { action: "create", input },
    );
  }
  return (
    <AccountDialog
      title={job ? "Chỉnh sửa tin tuyển dụng" : "Thêm tin tuyển dụng"}
      busy={busy}
      onClose={close}
    >
      <form className="account-editor career-editor" onSubmit={save}>
        <fieldset disabled={busy}>
          <label>
            Vị trí tuyển dụng <em>*</em>
            <input
              required
              maxLength={120}
              name="title"
              defaultValue={job?.title}
              placeholder="Ví dụ: Nhân viên bán hàng"
            />
          </label>
          <div className="career-pair">
            <label>
              Số liên hệ <em>*</em>
              <input
                type="tel"
                name="phone"
                required
                maxLength={22}
                placeholder="Nhập số liên hệ"
                defaultValue={job?.phone ?? ""}
              />
            </label>
            <label>
              Thứ tự hiển thị
              <input
                type="number"
                required
                name="sortOrder"
                min={1}
                max={2147483647}
                defaultValue={job?.sortOrder ?? nextOrder}
              />
            </label>
          </div>
          <label>
            Ghi chú
            <input
              name="note"
              maxLength={500}
              defaultValue={job?.note}
              placeholder="Địa điểm, khu vực tuyển dụng…"
            />
          </label>
          {sections.map((s, i) => (
            <div className="career-section" key={s.key}>
              <div>
                <label htmlFor={"section-" + s.key}>
                  Mục {i + 1} <em>*</em>
                </label>
                {sections.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSections(sections.filter((t) => t.key !== s.key))
                    }
                  >
                    Xóa mục
                  </button>
                )}
              </div>
              <input
                id={"section-" + s.key}
                required
                name={"title-" + s.key}
                maxLength={80}
                placeholder="Tiêu đề mục"
                defaultValue={s.title}
              />
              <textarea
                required
                aria-label={"Nội dung mục " + (i + 1)}
                name={"items-" + s.key}
                defaultValue={s.items.join("\n")}
                placeholder="Nhập mỗi ý trên một dòng"
                rows={4}
              />
            </div>
          ))}
          {sections.length < 8 && (
            <button
              className="admin-secondary-button"
              type="button"
              onClick={() =>
                setSections([
                  ...sections,
                  { key: crypto.randomUUID(), title: "", items: [] },
                ])
              }
            >
              + Thêm mục nội dung
            </button>
          )}
          <label className="career-visible">
            <input
              type="checkbox"
              name="isActive"
              defaultChecked={job?.isActive ?? false}
            />{" "}
            Hiển thị trên trang tuyển dụng
          </label>
        </fieldset>
        {(validation || error) && (
          <p className="admin-form-error" role="alert">
            {validation || error}
          </p>
        )}
        <footer>
          <button type="button" onClick={close} disabled={busy}>
            Hủy
          </button>
          <button type="submit" className="is-danger-solid" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu tin"}
          </button>
        </footer>
      </form>
    </AccountDialog>
  );
}

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("đ", "d");
}

export function AdminCareersPage() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["careers", "admin"],
    queryFn: () => fetchCareers(true),
  });
  const jobs = query.data ?? [];
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "HIDDEN">("ALL");
  const [editor, setEditor] = useState<Career | null>();
  const [deleting, setDeleting] = useState<Career | null>(null);
  const [notice, setNotice] = useState("");
  const canDelete = getAuthAccount()?.role === "ADMIN";
  const mutation = useMutation({
    mutationFn: changeCareer,
    onSuccess: async (_, change) => {
      setEditor(undefined);
      setDeleting(null);
      if (change.action === "create") {
        setSearch("");
        setStatus("ALL");
      }
      setNotice(
        change.action === "delete"
          ? "Đã xóa tin tuyển dụng"
          : change.action === "visibility"
            ? change.input.isActive
              ? "Đã đăng tin tuyển dụng"
              : "Đã ẩn tin tuyển dụng"
            : "Đã lưu tin tuyển dụng",
      );
      await client.invalidateQueries({ queryKey: ["careers"] });
    },
  });
  const error = mutation.isError
    ? (isAxiosError(mutation.error) &&
        mutation.error.response?.data?.error?.message) ||
      "Không thể cập nhật tin tuyển dụng. Vui lòng thử lại."
    : "";
  const busy = mutation.isPending;
  function close() {
    setEditor(undefined);
    setDeleting(null);
    mutation.reset();
  }
  const active = jobs.filter((j) => j.isActive).length;
  const term = normalize(search.trim());
  const results = jobs.filter(
    (j) =>
      (status === "ALL" || j.isActive === (status === "ACTIVE")) &&
      normalize(j.title + " " + j.phone).includes(term),
  );
  return (
    <section className="admin-page careers-admin">
      <div className="admin-breadcrumb">For Her / Tuyển dụng</div>
      <div className="career-heading">
        <div>
          <h1>Quản lý tuyển dụng</h1>
          {query.isSuccess && (
            <p>
              {jobs.length} vị trí <span>{active} đang tuyển</span>
              <span>{jobs.length - active} đang ẩn</span>
            </p>
          )}
        </div>
        <Link
          to="/careers"
          state={{ from: "/admin/careers" }}
          className="admin-secondary-button"
        >
          Xem trang tuyển dụng
        </Link>
        <button
          className="admin-primary-button"
          disabled={!query.isSuccess || busy}
          onClick={() => {
            close();
            setEditor(null);
          }}
        >
          + Thêm tin tuyển dụng
        </button>
      </div>
      <div className="career-panel">
        <div className="career-tools">
          <label>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
            <input
              type="search"
              placeholder="Tìm vị trí hoặc số liên hệ…"
              aria-label="Tìm vị trí hoặc số liên hệ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <AdminSelect
            id="career-filter"
            value={status}
            onChange={setStatus}
            ariaLabel="Lọc theo trạng thái"
            options={[
              { value: "ALL", label: "Tất cả trạng thái" },
              { value: "ACTIVE", label: "Đang tuyển" },
              { value: "HIDDEN", label: "Đang ẩn" },
            ]}
          />
          <span aria-live="polite">{results.length} tin</span>
        </div>
        {query.isPending ? (
          <p className="career-empty">Đang tải tin tuyển dụng…</p>
        ) : query.isError ? (
          <div className="career-empty" role="alert">
            Không tải được tin tuyển dụng.{" "}
            <button onClick={() => query.refetch()}>Thử lại</button>
          </div>
        ) : !results.length ? (
          <div className="career-empty">
            {jobs.length ? (
              <>
                <p>Không có tin phù hợp.</p>
                <button
                  onClick={() => {
                    setSearch("");
                    setStatus("ALL");
                  }}
                >
                  Xóa bộ lọc
                </button>
              </>
            ) : (
              "Chưa có tin tuyển dụng."
            )}
          </div>
        ) : (
          <div className="career-scroll">
            <table>
              <thead>
                <tr>
                  <th>Thứ tự</th>
                  <th>Vị trí tuyển dụng</th>
                  <th>Số liên hệ</th>
                  <th>Cập nhật</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {results.map((job) => (
                  <tr key={job.id}>
                    <td data-label="Thứ tự">{job.sortOrder}</td>
                    <td data-label="Vị trí tuyển dụng">
                      <strong>{job.title}</strong>
                      <small>
                        {job.sections.map((s) => s.title).join(" · ")}
                      </small>
                    </td>
                    <td data-label="Số liên hệ">{displayPhone(job.phone)}</td>
                    <td data-label="Cập nhật">
                      {new Date(job.updatedAt).toLocaleDateString("vi-VN")}
                    </td>
                    <td data-label="Trạng thái">
                      <span
                        className={
                          "admin-category-status" +
                          (job.isActive ? " is-visible" : "")
                        }
                      >
                        <i />
                        {job.isActive ? "Đang tuyển" : "Đang ẩn"}
                      </span>
                    </td>
                    <td data-actions="">
                      <div className="career-actions">
                        <button
                          disabled={busy}
                          onClick={() => {
                            close();
                            setEditor(job);
                          }}
                        >
                          Sửa
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => {
                            setNotice("");
                            mutation.mutate({
                              action: "visibility",
                              id: job.id,
                              input: { isActive: !job.isActive },
                            });
                          }}
                        >
                          {job.isActive ? "Ẩn" : "Hiện"}
                        </button>
                        {canDelete && (
                          <button
                            className="career-delete"
                            disabled={busy}
                            onClick={() => {
                              close();
                              setDeleting(job);
                            }}
                          >
                            Xóa
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {notice && <AdminToast title={notice} onClose={() => setNotice("")} />}
      {editor !== undefined ? (
        <CareerEditor
          job={editor}
          nextOrder={Math.max(0, ...jobs.map((j) => j.sortOrder)) + 1}
          close={close}
          error={error}
          busy={busy}
          submit={mutation.mutate}
        />
      ) : deleting ? (
        <AccountDialog title="Xóa tin tuyển dụng?" busy={busy} onClose={close}>
          <div className="account-editor">
            <p>Tin “{deleting.title}” sẽ bị xóa vĩnh viễn.</p>
            {error && (
              <p className="admin-form-error" role="alert">
                {error}
              </p>
            )}
            <footer>
              <button disabled={busy} onClick={close}>
                Hủy
              </button>
              <button
                disabled={busy}
                className="is-danger-solid"
                onClick={() =>
                  mutation.mutate({ action: "delete", id: deleting.id })
                }
              >
                Xóa tin
              </button>
            </footer>
          </div>
        </AccountDialog>
      ) : error ? (
        <AdminToast title={error} type="error" onClose={close} />
      ) : null}
    </section>
  );
}
