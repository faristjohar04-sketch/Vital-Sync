{pkgs}: {
  deps = [
    pkgs.libudev-zero
    pkgs.xorg.libxcb
    pkgs.expat
    pkgs.alsa-lib
    pkgs.libpng
    pkgs.libjpeg
    pkgs.cairo
    pkgs.pango
    pkgs.dbus
    pkgs.mesa
    pkgs.xorg.libXrandr
    pkgs.xorg.libXfixes
    pkgs.xorg.libXext
    pkgs.xorg.libXdamage
    pkgs.xorg.libXcomposite
    pkgs.xorg.libX11
    pkgs.libxkbcommon
    pkgs.libdrm
    pkgs.cups
    pkgs.at-spi2-atk
    pkgs.atk
    pkgs.nspr
    pkgs.nss
    pkgs.glib
  ];
}
