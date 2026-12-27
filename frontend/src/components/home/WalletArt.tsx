export function WalletArt() {
  return (
    <svg
      className="wallet-art"
      aria-hidden="true"
      viewBox="0 0 570 465"
      fill="none"
    >
      <defs>
        <linearGradient id="leather" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#43c88e" />
          <stop offset="1" stopColor="#099267" />
        </linearGradient>
        <pattern
          id="hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(28)"
        >
          <path d="M0 0V6" stroke="#133e32" strokeWidth="2" />
        </pattern>
        <g
          id="star"
          fill="#ffce56"
          stroke="#102e26"
          strokeWidth="2.6"
          strokeLinejoin="round"
        >
          <path d="M0 -29Q2 -2 23 0 Q2 2 0 29Q-2 2 -23 0Q-2 -2 0 -29Z" />
        </g>
        <g id="coin" stroke="#12392c" strokeWidth="3">
          <circle cy="6" r="42" fill="#e19a2b" />
          <circle r="42" fill="#ffcd4d" />
          <circle r="33" fill="#ffdf72" strokeWidth="2" />
          <path
            strokeLinecap="round"
            d="M13-11C8-23-13-18-13-8C-13 4 13-3 13 9C13 21-10 21-14 11M0-23V23"
            strokeWidth="5"
          />
        </g>
      </defs>
      <ellipse
        cx="286"
        cy="403"
        rx="185"
        ry="18"
        fill="#12372b"
        opacity=".14"
      />
      <path
        d="M44 246C-4 66 545 97 513 265C485 419 89 386 44 246Z"
        stroke="currentColor"
        opacity=".54"
        strokeWidth="1.6"
        strokeDasharray="6 7"
        transform="rotate(-26 280 235)"
      />
      <g
        stroke="#10382f"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g transform="rotate(-9 277 265)">
          <rect
            x="119"
            y="145"
            width="318"
            height="238"
            rx="26"
            fill="#124435"
          />
          <rect
            x="130"
            y="158"
            width="294"
            height="210"
            rx="17"
            fill="#082d23"
          />
          <g transform="rotate(-16 253 202)">
            <rect
              x="163"
              y="82"
              width="231"
              height="148"
              rx="13"
              fill="#bcf486"
            />
            <path
              d="M181 117Q199 117 199 99H357Q357 117 376 117V195Q357 195 357 212H199Q199 195 181 195Z"
              strokeWidth="2"
              fill="#a5e371"
            />
            <circle cx="277" cy="155" r="41" fill="#d7ff9d" />
            <path
              d="M287 143C282 134 265 138 265 148S289 151 289 161S268 174 265 165M277 132V178"
              strokeWidth="5"
            />
          </g>
          <g transform="rotate(21 310 215)">
            <rect
              x="223"
              y="97"
              width="228"
              height="146"
              rx="16"
              fill="#b4a5ff"
            />
            <path d="M224 118H450V144H224Z" fill="#183830" />
            <circle cx="404" cy="172" r="13" fill="#ffd269" strokeWidth="2" />
            <circle cx="420" cy="172" r="13" fill="#ff9877" strokeWidth="2" />
          </g>
          <path
            d="M135 186H419Q448 186 448 215V370Q448 398 420 398H144Q112 398 112 366V168Q113 185 135 186Z"
            fill="#145b44"
          />
          <path
            d="M134 181H414Q442 181 442 209V360Q442 388 414 388H141Q112 388 112 358V169Q114 181 134 181Z"
            fill="url(#leather)"
          />
          <path
            d="M137 194H410Q429 194 429 213V357Q429 375 410 375H144Q125 375 125 357V198"
            strokeWidth="1.8"
            strokeDasharray="6 6"
          />
          <path
            d="M442 252H361A37 37 0 0 0 361 326H442Q458 326 458 310V262Q458 249 442 242Z"
            fill="#10382f"
          />
          <path
            d="M445 242H358A37 37 0 0 0 358 316H446Q458 316 458 304V254Q458 242 445 242Z"
            fill="#b8f18b"
          />
          <circle cx="359" cy="279" r="15" fill="#ffd253" />
          <path d="M353 276Q355 271 361 272" stroke="#fff0ac" />
          <path
            d="M155 341L164 323M173 341L190 307M192 341L201 323"
            strokeWidth="9"
            stroke="#104331"
          />
          <path
            d="M118 350Q118 381 149 381H400L370 359H148Q123 359 118 350"
            fill="url(#hatch)"
            stroke="none"
            opacity=".26"
          />
        </g>
        <path
          stroke="currentColor"
          d="M87 147L60 132M96 132L81 105M76 166H51M457 124L475 103M468 141L497 133"
        />
      </g>
      <use href="#coin" transform="translate(386 58) rotate(19) scale(.84)" />
      <use href="#coin" transform="translate(94 343) rotate(-17) scale(1.15)" />
      <use href="#star" transform="translate(141 65) scale(.88)" />
      <use href="#star" transform="translate(503 310) scale(1.13)" />
      <use href="#star" transform="translate(459 367) scale(.52)" />
      <use href="#star" transform="translate(56 264) scale(.52)" />
    </svg>
  );
}
