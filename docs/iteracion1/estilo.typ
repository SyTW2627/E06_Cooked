// Berenjena, marfil y pistacho. Los logotipos conservan su violeta original.
#let principal = rgb("4E2A47")
#let acento = rgb("BECF8C")
#let crema = rgb("FBF7F0")
#let suave = rgb("F0F3E7")
#let tinta = rgb("2F2530")
#let secundario = rgb("746B72")
#let borde = rgb("E0D9DF")

// Encuadra los PNG facilitados, que tienen margen transparente.
// El archivo original se conserva intacto: solo se ajusta su encuadre.
#let marca(ruta, lienzo: (1, 1), region: (0, 0, 1, 1), ancho: 20mm) = {
  let factor = ancho / region.at(2)
  pad(
    left: -region.at(0) * factor,
    top: -region.at(1) * factor,
    right: -(lienzo.at(0) - region.at(0) - region.at(2)) * factor,
    bottom: -(lienzo.at(1) - region.at(1) - region.at(3)) * factor,
    image(ruta, width: lienzo.at(0) * factor),
  )
}

// Se encuadra solo el símbolo de la versión facilitada para la portada.
// Conserva sus proporciones originales y omite el texto de la Escuela.
#let marca-ull() = block(width: 11.5mm, above: 0pt, below: 0pt, clip: true,
  marca(logo-ull,
    lienzo: (459, 131), region: (35, 31, 46, 36), ancho: 11.5mm,
  ),
)
#let marca-escuela() = marca(logo-escuela,
  lienzo: (459, 131), region: (35, 31, 271, 62), ancho: 78mm,
)

// Títulos y texto.
#show heading: set text(fill: principal)
#show heading.where(level: 1): set text(
  font: "DejaVu Serif", size: 22pt, weight: "regular",
)
#show heading.where(level: 2): set text(size: 12pt, weight: "bold", fill: principal)
#set par(leading: 0.7em)

// Cabecera de todas las páginas interiores, incluido el índice.
// La marca de la Escuela aparece exclusivamente en portada.typ.
#set page(
  header-ascent: 8mm,
  header: [
    #grid(
      columns: (17mm, 1fr), column-gutter: 6mm,
      align: (left + horizon, right + horizon),
      marca-ull(),
      [
        #set text(size: 8pt, fill: secundario)
        #nombre-web \
        #text(size: 7pt)[SyTW · Anteproyecto]
      ],
    )
    #v(2.5mm)
    #line(length: 100%, stroke: 0.5pt + borde)
  ],
  footer: context [
    #line(length: 100%, stroke: 0.5pt + borde)
    #v(2mm)
    #set text(size: 8pt, fill: secundario)
    Curso #curso
    #h(1fr)
    #counter(page).display("1")
  ],
)

// Tablas: cabecera berenjena y filas alternas en pistacho suave.
#set table(
  inset: (x: 8pt, y: 7pt),
  stroke: 0.4pt + borde,
  fill: (x, y) => if y == 0 { principal }
    else if calc.odd(y) { suave } else { white },
)
#show table.cell.where(y: 0): set text(fill: white, weight: "bold")

#show figure.caption: set text(size: 8.5pt, fill: secundario)
#show link: set text(fill: principal)
