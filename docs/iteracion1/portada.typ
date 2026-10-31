#show: doc => {
  page(
    paper: "a4",
    margin: 20mm,
    fill: crema,
    header: none,
    footer: none,
    numbering: none,
  )[
    #set text(font: "DejaVu Sans", fill: tinta, lang: "es")
    #set par(justify: false)

    #grid(
      columns: (1fr, auto),
      align: (left + horizon, right + horizon),
      marca-escuela(),
      [
        #set text(size: 8pt, fill: secundario)
        CURSO \
        #curso
      ],
    )

    #v(24mm)
    #text(size: 9pt, weight: "bold", tracking: 1.4pt, fill: principal)[Sprint 1]
    #v(5mm)
    #rect(width: 27mm, height: 1.5mm, fill: acento, stroke: none)
    #v(9mm)
    // El nombre y el lema forman un único bloque centrado y compacto.
    #align(center)[
      #block(width: 100%, height: 64mm, above: 0pt, below: 0pt, breakable: false)[
        #align(center + horizon)[
          #set par(justify: false, spacing: 0pt, leading: 0.5em)
          #text(font: "DejaVu Sans", size: 50pt, weight: "bold", fill: principal)[#nombre-web]
          #v(5mm)
          #text(size: 14pt, fill: secundario)[#lema]
          #v(5mm)
          #text(size: 14pt, fill: secundario, weight: "bold")[#descripcion-web]

        ]
      ]
    ]

    #v(10mm)
    #block(width: 100%, inset: 6mm, fill: acento, radius: 2mm)[
      #text(size: 8pt, weight: "bold", tracking: 0.7pt, fill: principal)[SPRINT 1]
      #v(0mm)
      #text(size: 10pt)[#asignatura]
    ]

    #v(1fr)
    #line(length: 100%, stroke: 0.7pt + borde)
    #v(6mm)
    #grid(
      columns: (1fr, 1fr), column-gutter: 9mm,
      [
        #text(size: 8pt, tracking: 1pt, fill: principal)[#upper(grupo)]
        #v(3mm)
        #stack(spacing: 2mm, ..equipo.map(nombre => text(size: 9pt, nombre)))
      ],
      [
        #text(size: 8pt, tracking: 1pt, fill: principal)[Escuela Superior de Ingeniería y Tecnología]
        #v(3mm)
        #text(size: 9pt, fill: secundario)[#grado]
        #v(2mm)
        #text(size: 9pt, fill: secundario)[#universidad]
      ],
    )
    #v(8mm)
    #text(size: 8pt, fill: secundario)[#fecha]
  ]

  doc
}
