'use client'

/**
 * CampHeader - Reusable camp banner component
 * 
 * Edit the constants below to update across all pages:
 * - CAMP_TITLE: Main heading
 * - CAMP_VENUE / CAMP_ADDRESS: Location info
 * - CAMP_VERSE / CAMP_VERSE_REF: Scripture quote
 * - Logo file: /public/camp-logo.png
 */

const CAMP_TITLE = 'Camp Registration 2026'
const CAMP_VENUE = 'Lakeview Methodist Conference Center'
const CAMP_ADDRESS = '400 Private Road 6036, Palestine TX 75801'
const CAMP_VERSE = 'Do not let any unwholesome talk come out of your mouths, but only what is helpful for building others up according to their needs, that it may benefit those who listen.'
const CAMP_VERSE_REF = 'Ephesian 4:29'
const CAMP_LOGO = '/camp-logo.png'

export default function CampHeader({ compact = false }) {
  const logoSize = compact ? '90px' : '130px'

  return (
    <div
      className="camp-card p-6"
      style={{ background: 'linear-gradient(135deg, #f5eed8 0%, #fff 60%, #f5eed8 100%)' }}
    >
      <div className="flex items-start gap-5">
        {/* Logo */}
        <img
          src={CAMP_LOGO}
          alt={`${CAMP_TITLE} Logo`}
          className="flex-shrink-0 drop-shadow-md"
          style={{ width: logoSize, height: logoSize, objectFit: 'contain' }}
        />
        {/* Info */}
        <div className="flex-1 min-w-0">
          <h1 className={`font-display font-bold text-camp-forest leading-tight ${compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}>
            {CAMP_TITLE}
          </h1>
          <p className="text-camp-bark/80 text-sm font-medium mt-1">
            📍 {CAMP_VENUE}<br />
            <span className="text-camp-bark/60">{CAMP_ADDRESS}</span>
          </p>
          {!compact && (
            <div className="mt-3 pt-3 border-t border-camp-sage/20">
              <p className="text-camp-pine/80 text-sm italic font-display leading-snug">
                &ldquo;{CAMP_VERSE}&rdquo;
              </p>
              <p className="text-camp-bark/50 text-xs mt-1 font-semibold">— {CAMP_VERSE_REF}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export { CAMP_TITLE, CAMP_VENUE, CAMP_ADDRESS, CAMP_VERSE, CAMP_VERSE_REF, CAMP_LOGO }