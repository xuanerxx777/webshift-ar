import type { Action } from '../ar/motion'

const rose = '#ff4646'
function Palm({ cast = false }: { cast?: boolean }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path
        fill="#181522"
        stroke="#fff"
        strokeWidth="2.35"
        d={
          cast
            ? 'M22 94 23 73Q13 64 14 52L10 23Q10 16 15 18Q18 18 20 26L24 42Q26 35 33 40Q36 32 44 38L47 12Q49 5 54 9Q56 11 55 18L54 53 69 41Q75 36 78 41Q80 45 74 50L61 65Q56 74 50 78L50 94'
            : 'M22 94 23 76Q14 67 14 52L9 26Q8 20 13 20Q16 20 18 27L23 43 20 14Q20 7 25 8Q28 8 29 14L33 40 34 8Q35 1 39 3Q43 4 43 10L42 41 50 16Q53 10 57 13Q60 15 57 23L52 52 68 39Q74 35 76 40Q78 44 73 48L60 66Q56 74 50 78L50 94'
        }
      />
      {cast ? (
        <g fill="#262037" stroke="#fff" strokeWidth="2">
          <path d="M24 44Q24 36 30 37Q35 37 35 43L35 56Q35 61 30 61Q24 61 24 55Z" />
          <path d="M35 41Q36 34 41 35Q47 35 46 43L46 54Q45 60 41 60Q35 60 35 55Z" />
        </g>
      ) : null}
      <path
        d="M52 53Q39 58 41 70M30 76L42 79M18 53Q17 64 28 72M21 52L28 68M48 48L51 33"
        stroke="#b4b1ca"
        strokeWidth="1.4"
        fill="none"
      />
      <path d="M25 90 26 80 47 84 48 91" fill={rose} opacity=".37" />
      <path d="M23 81 49 86M23 86 48 91" stroke={rose} strokeWidth="1.75" />
    </g>
  )
}
export function HandArt({ action }: { action: Action }) {
  return (
    <svg className="hand-art" viewBox="0 0 124 110" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={'ink' + action} x2=".1" y2="1">
          <stop stopColor="white" offset=".81" />
          <stop stopColor="white" stopOpacity="0" offset="1" />
        </linearGradient>
        <mask id={action}>
          <rect width="124" height="110" fill={'url(#ink' + action + ')'} />
        </mask>
      </defs>
      <g mask={'url(#' + action + ')'}>
        {action === 'weave' ? (
          <>
            <g transform="translate(-4 26) rotate(-13 32 52) scale(.69 .81)">
              <Palm />
            </g>
            <g transform="translate(128 26) scale(-1 1) rotate(-13 32 52) scale(.69 .81)">
              <Palm />
            </g>
            <g stroke={rose} strokeWidth="1.65">
              <path d="M6 51Q59 68 117 51M14 37Q62 54 110 37M26 30Q62 43 98 30M37 34Q62 54 87 34M46 55Q62 77 78 55M27 31Q66 46 77 56M97 31Q62 46 46 55M37 34Q65 54 87 34M62 37V66M48 36Q57 48 51 61M76 36Q68 48 73 61" />
            </g>
            <path fill={rose} d="M62 27 59 16 64 16ZM51 28 42 21 46 19ZM73 28 78 19 82 22Z" />
          </>
        ) : action === 'reset' ? (
          <g transform="translate(25 11) rotate(-12 39 50)" strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M16 98 16 73Q6 64 6 48L7 32Q7 21 19 23Q24 12 35 17Q43 10 51 16Q65 13 67 24L68 45Q74 47 70 58L59 75 59 98"
              fill="#1b1829"
              stroke="#fff"
              strokeWidth="2.5"
            />
            <path
              d="M19 24 19 43Q18 53 13 51Q7 50 7 42M35 18 34 42Q33 51 26 51Q18 50 19 42M51 16 51 41Q48 49 42 49Q34 48 34 42M68 42Q67 48 59 47Q51 46 51 38"
              stroke="white"
              strokeWidth="2.2"
            />
            <path
              d="M69 49Q62 33 44 38L29 42Q27 51 36 53L50 53Q39 57 39 66"
              fill="#211c2e"
              stroke="white"
              strokeWidth="2.3"
            />
            <path
              d="M13 56 21 65 33 69M18 59 28 65M40 45 33 46M44 74 54 72"
              stroke="#aaa3bc"
              strokeWidth="1.6"
            />
            <path d="M16 79 59 85M16 85 59 90" stroke={rose} strokeWidth="2.3" />
            <path
              fill={rose}
              d="M-4 22 -16 12 -19 18ZM-6 39 -21 37 -19 43ZM75 24 86 11 90 17ZM77 36 94 33 92 40Z"
            />
          </g>
        ) : action === 'fire' ? (
          <>
            <g transform="translate(58 8) rotate(40 25 50) scale(-.88 .89) translate(-63 0)">
              <Palm cast />
            </g>
            <g stroke={rose} strokeWidth="2" strokeLinecap="round">
              <path d="M46 81Q59 54 123 17M45 82Q65 65 120 22M47 80Q73 65 118 6M44 82Q58 47 122 13" />
              <path
                d="M69 47Q78 43 76 58M82 36Q90 31 88 49M97 26Q104 21 104 34M110 16Q114 15 117 25"
                strokeWidth="1.2"
              />
            </g>
            <path fill="#fff" d="M46 79 42 65 49 76 60 70 51 81 57 90 46 84 36 91 41 82 30 77Z" />
          </>
        ) : (
          <>
            <g transform="translate(24 8) rotate(-13 40 45)">
              <Palm cast />
            </g>
            <path
              fill={rose}
              d="M28 20 11 11 15 18ZM77 24 91 6 95 12ZM86 32 107 24 106 31ZM22 34 4 36 8 30ZM85 77 106 85 102 90ZM28 69 11 83 10 77Z"
            />
            <path
              d="M25 47 13 59 23 59 16 77 36 52 26 53ZM97 50 82 63 92 61 85 75 106 55 95 56Z"
              fill={rose}
            />
          </>
        )}
      </g>
    </svg>
  )
}
