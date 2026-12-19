export function GuideVideo({ source }: { source: string }) {
  const style = "block aspect-video w-full rounded-lg border-0 bg-black object-contain";
  if (/^[\w-]{11}$/.test(source)) return <iframe title="Hướng dẫn cách đo" className={style}
    src={"https://www.youtube-nocookie.com/embed/" + source} allowFullScreen loading="lazy" />;
  if (!source.startsWith("/uploads/guide-") && !source.startsWith("blob:")) return null;
  return <video aria-label="Hướng dẫn cách đo" className={style} controls playsInline preload="metadata" src={source}/>;
}
