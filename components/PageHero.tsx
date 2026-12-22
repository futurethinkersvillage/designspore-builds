import Image from 'next/image'

interface Props {
  image: string
  alt: string
  title: string
  children?: React.ReactNode
  /** CSS object-position, to keep the subject clear of the text. */
  position?: string
}

export default function PageHero({ image, alt, title, children, position = 'center' }: Props) {
  return (
    <section className="relative min-h-[62dvh] flex items-end bg-bark overflow-hidden">
      <Image src={image} alt={alt} fill priority sizes="100vw" className="object-cover" style={{ objectPosition: position }} />
      <div className="absolute inset-0 bg-gradient-to-t from-bark via-bark/45 to-bark/25" />
      <div className="container-content relative pb-14 md:pb-16 pt-36">
        <h1 className="heading-display text-parchment max-w-4xl">{title}</h1>
        {children && <div className="body-lead text-parchment max-w-[560px] mt-5">{children}</div>}
      </div>
    </section>
  )
}
