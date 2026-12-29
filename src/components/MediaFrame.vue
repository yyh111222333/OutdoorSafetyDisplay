<template>
  <g>
    <defs>
      <linearGradient id="bezel" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#215499"/><stop offset=".12" stop-color="#071c3c"/>
        <stop offset=".5" stop-color="#0b325e"/><stop offset=".88" stop-color="#071c3c"/>
        <stop offset="1" stop-color="#245699"/>
      </linearGradient>
      <linearGradient id="bracket" x2=".91" y2=".52">
        <stop stop-color="#c3f9ff"/><stop offset=".26" stop-color="#54d6ff"/>
        <stop offset="1" stop-color="#166dff" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="track">
        <stop stop-color="#2585ef"/><stop offset=".82" stop-color="#35ceff"/><stop offset="1" stop-color="#a5f9ff"/>
      </linearGradient>
      <path id="glass" d="M0 24L24 0H1364L1388 24V904L1364 928H24L0 904Z"/>
      <path id="aperture" d="M0 21L21 0H1367L1388 21V907L1367 928H21L0 907Z"/>
      <clipPath id="apertureClip"><use href="#aperture"/></clipPath>
      <g id="bracketProfile">
        <path d="M1 154V24L24 1H239" fill="none" stroke="url(#bracket)" stroke-width="3"/>
        <path d="M4 99V26L26 4H148L137 9H29L9 29V88Z" fill="url(#bracket)"/>
        <path d="M6 196V128M63 6H282" stroke="#3d98ff" stroke-opacity=".5"/>
      </g>
      <g id="monitorEdge">
        <use href="#bracketProfile"/>
        <use href="#bracketProfile" transform="translate(1388 0) scale(-1 1)"/>
        <path d="M290 2H480L490 -4H898L908 2H1098" fill="none" stroke="url(#edgeLight)" stroke-width="1.5"/>
        <path d="M481 2L492 -4H896L907 2Z" fill="#1964ad" fill-opacity=".52"/>
        <path d="M413 1H975" fill="none" stroke="url(#edgeLight)" stroke-width="2.5"/>
        <ellipse cx="694" cy="1" rx="218" ry="13" fill="url(#lightPool)"/>
      </g>
    </defs>

    <use href="#glass" fill="url(#bezel)" stroke="#3675bf" stroke-width="1.4"/>
    <!-- 保留整幅媒体的统一坐标系，识别框、视频、封面一同缩放。 -->
    <g transform="translate(9 6) scale(.987)">
      <g clip-path="url(#apertureClip)">
        <slot/>
        <rect y="922" width="1388" height="6" fill="#031129" opacity=".74"/>
        <rect y="922" width="1388" height="6" class="run" fill="url(#track)"/>
      </g>
      <use href="#aperture" stroke="#5e9fd3" stroke-opacity=".65" stroke-width="1.6" fill="none"/>
    </g>
    <use href="#monitorEdge"/>
    <use href="#monitorEdge" transform="translate(0 928) scale(1 -1)"/>
    <ellipse cx="694" cy="931" rx="397" ry="18" fill="url(#lightPool)" opacity=".45"/>
  </g>
</template>
