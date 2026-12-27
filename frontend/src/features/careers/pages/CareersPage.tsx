import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { getAuthAccount } from "@/features/auth/model/auth.session";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import { displayPhone, fetchCareers } from "../api/careers.api";

function HiringPoster({ label, phone }: { label: string; phone: string }) {
  return (
    <div className="relative mx-auto flex aspect-square min-h-[268px] w-full max-w-[300px] flex-col items-center justify-center overflow-hidden rounded-bl-[42px] rounded-tr-[42px] bg-[#b71920] px-6 pb-10 text-center text-white shadow-[0_18px_40px_rgba(183,25,32,0.22)]">
      <span
        className="absolute -left-10 -top-10 size-32 rounded-full border border-white/15"
        aria-hidden="true"
      />
      <span
        className="absolute -bottom-16 -right-12 size-48 rounded-full border border-white/15"
        aria-hidden="true"
      />
      <span className="text-xs font-bold uppercase tracking-[0.2em]">
        FOR HER
      </span>
      <span className="mt-8 text-sm font-semibold uppercase tracking-[0.2em] text-white/75">
        We are
      </span>
      <strong className="mt-1 text-4xl font-bold uppercase tracking-[0.08em] sm:text-5xl">
        Hiring
      </strong>
      <span className="mt-7 break-words line-clamp-2 text-[0.68rem] font-semibold uppercase tracking-[0.08em] sm:text-xs">
        {label}
      </span>
      <span className="absolute inset-x-0 bottom-0 bg-[#fff0b9] px-3 py-3 text-[0.6rem] font-bold uppercase tracking-[0.06em] text-[#8f1b20]">
        Liên hệ ứng tuyển · {displayPhone(phone)}
      </span>
    </div>
  );
}

export function CareersPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const account = getAuthAccount();
  const fromAdmin =
    location.state?.from === "/admin/careers" &&
    account?.status === "ACTIVE" &&
    (account.role === "ADMIN" || account.role === "STAFF");
  const {
    data: jobs = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["careers", "public"],
    queryFn: () => fetchCareers(),
    refetchInterval: 60000,
  });
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href="#careers-main" className="skip-link">
        Đi đến nội dung chính
      </a>
      <HomeHeader breadcrumb="Tuyển dụng" />

      <main
        id="careers-main"
        className="content-logo-axis site-shell site-gutter py-10 sm:py-14 lg:py-16"
      >
        <header className="relative text-center">
          {fromAdmin && (
            <button
              type="button"
              className="account-back mb-5 md:absolute md:right-0 md:top-1/2 md:mb-0 md:-translate-y-1/2"
              aria-label="Quay lại quản lý tuyển dụng"
              onClick={() => navigate(-1)}
            >
              <span aria-hidden="true">←</span> Quay lại
            </button>
          )}
          <h1 className="text-4xl font-bold tracking-[-0.025em] sm:text-5xl">
            Cơ hội nghề nghiệp
          </h1>
        </header>

        <div className="mt-12 space-y-8 sm:mt-16 sm:space-y-10">
          {isPending ? (
            <p role="status" className="text-center">
              Đang tải tin tuyển dụng…
            </p>
          ) : isError ? (
            <p role="alert" className="text-center">
              Không tải được tin tuyển dụng.{" "}
              <button className="underline" onClick={() => refetch()}>
                Thử lại
              </button>
            </p>
          ) : !jobs.length ? (
            <p className="text-center">Hiện chưa có vị trí đang tuyển.</p>
          ) : (
            jobs.map((job) => (
              <article
                key={job.id}
                className="grid [overflow-wrap:anywhere] overflow-hidden rounded-bl-[48px] rounded-tr-[48px] border border-neutral-200 bg-white p-5 shadow-[0_16px_50px_rgba(0,0,0,0.06)] sm:p-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-12 lg:p-10"
                aria-labelledby={`job-${job.id}`}
              >
                <div className="flex items-center justify-center bg-neutral-50 px-4 py-8 sm:px-8 lg:rounded-bl-[32px] lg:rounded-tr-[32px]">
                  <HiringPoster label={job.title} phone={job.phone} />
                </div>

                <div className="flex min-w-0 flex-col pt-8 lg:pt-1">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-5">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#b31f29]">
                        Vị trí đang tuyển
                      </span>
                      <h2
                        id={`job-${job.id}`}
                        className="mt-2 text-2xl font-bold uppercase tracking-[-0.01em] text-neutral-950 sm:text-3xl"
                      >
                        {job.title}
                      </h2>
                    </div>
                    <span className="rounded-full bg-[#fff1f2] px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#a91c25]">
                      Đang tuyển
                    </span>
                  </div>

                  {job.note && (
                    <p className="mt-5 border-l-2 border-[#b31f29] pl-4 text-sm font-semibold text-neutral-700">
                      {job.note}
                    </p>
                  )}

                  <div className="mt-6 grid gap-6 xl:grid-cols-2 xl:gap-8">
                    {job.sections.map((section, sectionIndex) => (
                      <section key={sectionIndex}>
                        <h3 className="text-sm font-bold uppercase tracking-[0.08em] text-neutral-950">
                          {section.title}
                        </h3>
                        <ul className="mt-3 space-y-3 text-sm leading-6 text-neutral-600">
                          {section.items.map((item, itemIndex) => (
                            <li key={itemIndex} className="relative pl-5">
                              <span
                                className="absolute left-0 top-[0.65rem] size-1.5 rounded-full bg-[#b31f29]"
                                aria-hidden="true"
                              />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
                    <a
                      href={`tel:${job.phone}`}
                      className="inline-flex min-h-12 items-center justify-center rounded-bl-[18px] rounded-tr-[18px] border border-neutral-950 bg-neutral-950 px-6 text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors duration-200 hover:bg-white hover:text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                    >
                      Liên hệ ứng tuyển
                    </a>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
