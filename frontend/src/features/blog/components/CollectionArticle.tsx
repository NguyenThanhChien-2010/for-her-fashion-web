import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { HomeHeader } from "@/features/home/components/HomeHeader";
import { SiteFooter } from "@/features/home/components/SiteFooter";
import "../styles/collection-article.css";

function CloudLines() {
  return (
    <svg className="vh-cloud" viewBox="0 0 420 220" fill="none" stroke="currentColor" aria-hidden="true">
      {[0, 5, 10, 15, 20].map(offset => (
        <path key={offset} transform={`translate(0 ${offset})`}
          d="M-8 127 Q64 132 91 94 C124 47 153 88 183 51 C214 11 266 30 275 70 C318 49 334 104 300 108 C273 111 276 84 289 87 M300 108 C217 112 234 160 149 154 Q75 148 -8 203" />
      ))}
      <path d="M-8 88 C81 104 43 40 136 45 S160 -6 259 2 M83 211 C195 165 231 234 309 159 Q333 132 409 137" />
    </svg>
  );
}

export function CollectionLink() {
  return <Link to="/products?category=ao-dai" className="vh-shop">Khám phá BST áo dài <span aria-hidden="true">→</span></Link>;
}

interface ArticleProps {
  slug: string;
  name: string;
  title: ReactNode;
  coverAlt: string;
  coverWidth?: number;
  coverHeight?: number;
  category?: string;
  children: ReactNode;
}

export function CollectionArticle({ slug, name, title, coverAlt, coverWidth = 1400, coverHeight = 789, category = "Bộ sưu tập áo dài", children }: Readonly<ArticleProps>) {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <a href={`#${slug}`} className="skip-link">Đến bài viết</a>
      <HomeHeader breadcrumb={`Blog / ${name}`} />
      <main id={slug}>
        <article className="collection-article">
          <header className="vh-hero">
            <img className="vh-cover" width={coverWidth} height={coverHeight} fetchPriority="high"
              src={`/assets/blog/${slug}/cover.png`} alt={coverAlt} />
            <CloudLines />
            <div className="vh-intro">
              <p className="vh-label">{category}</p>
              <h1>{title}</h1>
            </div>
          </header>

          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
