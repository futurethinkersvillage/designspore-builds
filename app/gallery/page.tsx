import type { Metadata } from 'next'
import Image from 'next/image'
import CtaBand from '@/components/CtaBand'

export const metadata: Metadata = {
  title: 'Gallery',
  description: 'Photos of the creek, the lake, the glamping dome, the golf course and the sauna at Wells Gray Golf & RV Resort.',
}

/** Photo, caption, wide. Each row is one wide photo and two narrow ones. */
const photos: [string, string, boolean][] = [
  ['/images/stay-dome-dusk.jpg', 'The glamping dome under a pink evening sky', true],
  ['/images/lake.jpg', 'Clouds reflected in the lake', false],
  ['/images/PXL_20250629_025242307-EDIT-scaled.jpg', 'The barrel sauna beside the creek', false],
  ['/images/golf-light.jpg', 'Low sun across a fairway', true],
  ['/images/creek.jpg', 'The creek running over boulders', false],
  ['/images/20210731_180321-scaled.jpg', 'A fifth wheel beside the creek', false],
  ['/images/gazebo-dawn.jpg', 'Sunrise over the gazebo', true],
  ['/images/461719795_10162000089565148_4909250211936855684_n.jpg', 'A bride and her bridesmaids on the golf course', false],
  ['/images/PXL_20230924_013649576-scaled.jpg', 'People around the fire in the gazebo', false],
  ['/images/wellsgraygolf8.jpg', 'The golf course and the lake from the air', true],
  ['/images/stay-cabins.jpg', 'The red sleeping cabins in autumn', false],
  ['/images/cabin-table-umbrella.jpg', 'A sleeping cabin with its picnic table', false],
  ['/images/457303431_10161883687870148_8848637454076928890_n.jpg', 'A couple beside the creek on their wedding day', false],
  ['/images/stay-corral.jpg', 'Horses grazing in the field', true],
  ['/images/moose.jpg', 'A moose beside the lake', false],
  ['/images/covered-tent.jpg', 'A covered tent site', false],
  ['/images/creek-autumn.jpg', 'Autumn trees along the creek', true],
  ['/images/stay-dome-interior.jpg', 'Inside the glamping dome', false],
  ['/images/461692343_10162000088875148_5722285476960156898_n.jpg', 'A table set for a wedding dinner', false],
  ['/images/20210924_172621-scaled.jpg', 'A motorhome under yellow trees', true],
  ['/images/PXL_20250604_163055857-EDIT-scaled.jpg', 'Two chairs by the creek', false],
  ['/images/creek-table.jpg', 'A picnic table at a creekside site', false],
  ['/images/PXL_20240701_001257503-scaled.jpg', 'Guests in front of the camp store', true],
  ['/images/full-service-trailer.jpg', 'A full service RV site', false],
  ['/images/disc-golf.jpg', 'Disc golf at dusk', false],
]

export default function GalleryPage() {
  return (
    <>
      <section className="section-dark pt-32 md:pt-40 pb-20 md:pb-28">
        <div className="container-content">
          <h1 className="heading-display mb-10 md:mb-14">The resort in photos</h1>
          <ul className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {photos.map(([src, caption, wide]) => (
              <li key={src} className={wide ? 'col-span-2' : ''}>
                <figure>
                  <div className={`relative rounded-lg overflow-hidden ${wide ? 'h-[240px]' : 'h-[190px]'} md:h-[340px]`}>
                    <Image src={src} alt="" fill sizes={wide ? '(max-width: 768px) 100vw, 50vw' : '(max-width: 768px) 50vw, 25vw'} className="object-cover" />
                  </div>
                  <figcaption className="font-body text-sm text-parchment/80 mt-2 mb-3">{caption}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CtaBand text="See it in person." />
    </>
  )
}
