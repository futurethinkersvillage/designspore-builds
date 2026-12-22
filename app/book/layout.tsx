/** No overflow clipping here: it would stop the date bar from sticking. */
export default function BookLayout({ children }: { children: React.ReactNode }) {
  return <div className="bg-bark text-parchment min-h-[100dvh] pb-20 lg:pb-0 pt-16 md:pt-20">{children}</div>
}
