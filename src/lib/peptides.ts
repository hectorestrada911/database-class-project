export type Language = 'es' | 'en'
export type Text = Record<Language, string>
export const both = (es: string, en: string): Text => ({ es, en })

/** The quantity a product starts at, the smallest the stepper allows, and the most it allows. */
export const DEFAULT_DOSES = 10
export const MIN_DOSES = 1
export const MAX_DOSES = 500

// Placeholder catalog. Prices are sample MXN amounts per dose, and the size of a dose is not defined yet.
export const PEPTIDES = [
  {
    id: 'reta', name: 'Reta', title: both('Retatrutida', 'Retatrutide'), aliases: ['LY3437943'], price: 1850,
    category: both('En investigación', 'Investigational'),
    does: both('Agonista triple que se estudia para bajar de peso y controlar la glucosa.',
      'A triple agonist studied for weight loss and blood glucose control.'),
    how: both('Activa tres receptores a la vez: GIP, GLP-1 y glucagón. Los dos primeros reducen el apetito y regulan la insulina. Se cree que el tercero aumenta el gasto de energía.',
      'Activates three receptors at once: GIP, GLP-1 and glucagon. The first two curb appetite and regulate insulin. The third is thought to raise energy expenditure.'),
    use: both('Obesidad y diabetes tipo 2, en ensayos clínicos de fase 3.', 'Obesity and type 2 diabetes, in phase 3 clinical trials.'),
    evidence: both('En un ensayo de fase 2, la dosis más alta logró una reducción media de peso cercana al 24 % a las 48 semanas. Sigue en investigación.',
      'In a phase 2 trial, the highest dose produced a mean weight reduction of about 24% at 48 weeks. It remains investigational.'),
  },
  {
    id: 'sema', name: 'Sema', title: both('Semaglutida', 'Semaglutide'), aliases: ['Ozempic', 'Wegovy'], price: 1450,
    category: both('Con receta', 'Prescription'),
    does: both('Análogo de GLP-1 que reduce el apetito y ayuda a controlar la glucosa.',
      'A GLP-1 analogue that reduces appetite and helps control blood glucose.'),
    how: both('Imita a la hormona GLP-1: estimula la insulina cuando sube la glucosa, retrasa el vaciado del estómago y aumenta la saciedad.',
      'Mimics the hormone GLP-1: it stimulates insulin when glucose rises, slows stomach emptying and increases fullness.'),
    use: both('Diabetes tipo 2 y control crónico del peso, según la presentación.', 'Type 2 diabetes and chronic weight management, depending on the product.'),
    evidence: both('Medicamento aprobado en muchos países. En el ensayo STEP 1, la pérdida media de peso fue cercana al 15 % a las 68 semanas.',
      'An approved medicine in many countries. In the STEP 1 trial, mean weight loss was about 15% at 68 weeks.'),
  },
  {
    id: 'tirz', name: 'Tirz', title: both('Tirzepatida', 'Tirzepatide'), aliases: ['Mounjaro', 'Zepbound'], price: 1650,
    category: both('Con receta', 'Prescription'),
    does: both('Agonista dual de GIP y GLP-1 para el control de la glucosa y del peso.',
      'A dual GIP and GLP-1 agonist for blood glucose and weight management.'),
    how: both('Activa los receptores de GIP y GLP-1. Mejora la secreción de insulina cuando sube la glucosa y reduce el apetito.',
      'Activates GIP and GLP-1 receptors. It improves insulin secretion when glucose rises and reduces appetite.'),
    use: both('Diabetes tipo 2 y control crónico del peso, según la presentación.', 'Type 2 diabetes and chronic weight management, depending on the product.'),
    evidence: both('Medicamento aprobado en muchos países. En SURMOUNT-1, la pérdida media de peso llegó a cerca del 21 % a las 72 semanas con la dosis más alta.',
      'An approved medicine in many countries. In SURMOUNT-1, mean weight loss reached about 21% at 72 weeks on the highest dose.'),
  },
  {
    id: 'bpc', name: 'BPC-157', title: both('Pentadecapéptido sintético', 'Synthetic pentadecapeptide'), aliases: ['BPC157', 'body protection compound'], price: 1150,
    category: both('Preclínico', 'Preclinical'),
    does: both('Péptido que se estudia en modelos de reparación de tendón, músculo y mucosa gástrica.',
      'A peptide studied in models of tendon, muscle and stomach-lining repair.'),
    how: both('Es un fragmento de una proteína del jugo gástrico. En modelos animales se asocia con la formación de vasos sanguíneos y la reparación del tejido.',
      'A fragment of a protein found in gastric juice. In animal models it is linked to new blood vessel formation and tissue repair.'),
    use: both('Investigación de lesiones de tejido blando y del tracto digestivo.', 'Research on soft-tissue and digestive-tract injury.'),
    evidence: both('Casi todos los datos vienen de estudios en animales. No hay ensayos clínicos sólidos en personas y no está aprobado como medicamento.',
      'Nearly all data come from animal studies. There are no robust human trials and it is not an approved medicine.'),
  },
  {
    id: 'tb500', name: 'TB-500', title: both('Fragmento de timosina β4', 'Thymosin β4 fragment'), aliases: ['TB500'], price: 1250,
    category: both('En investigación', 'Investigational'),
    does: both('Fragmento sintético de la timosina β4, una proteína ligada a la reparación de tejidos.',
      'A synthetic fragment of thymosin β4, a protein linked to tissue repair.'),
    how: both('La timosina β4 se une a la actina y ayuda a que las células migren hacia una lesión, un paso de la cicatrización.',
      'Thymosin β4 binds actin and helps cells migrate toward an injury, one step in wound healing.'),
    use: both('Investigación de cicatrización y recuperación de lesiones.', 'Research on wound healing and injury recovery.'),
    evidence: both('Los ensayos clínicos se hicieron con la proteína completa, no con este fragmento. No está aprobado para uso en personas.',
      'Clinical trials used the full protein, not this fragment. It is not approved for use in people.'),
  },
  {
    id: 'ghk', name: 'GHK-Cu', title: both('Tripéptido de cobre', 'Copper tripeptide'), aliases: ['GHKCu'], price: 1050,
    category: both('Cosmética', 'Cosmetic'),
    does: both('Tripéptido de cobre que se usa en fórmulas tópicas para el cuidado de la piel.',
      'A copper tripeptide used in topical skin-care formulas.'),
    how: both('Se une al cobre. En estudios de laboratorio estimula la producción de colágeno y de otros componentes de la matriz de la piel.',
      'It binds copper. In laboratory studies it stimulates production of collagen and other components of the skin matrix.'),
    use: both('Cosmética tópica. También se investiga en cicatrización.', 'Topical cosmetics. Also researched in wound healing.'),
    evidence: both('Hay estudios pequeños con productos tópicos. El uso inyectable no tiene respaldo clínico.',
      'Small studies exist for topical products. Injectable use has no clinical backing.'),
  },
  {
    id: 'cjc', name: 'CJC-1295', title: both('Análogo de GHRH', 'GHRH analogue'), aliases: ['CJC1295'], price: 1350,
    category: both('En investigación', 'Investigational'),
    does: both('Análogo de GHRH de acción prolongada que eleva la hormona del crecimiento y el IGF-1.',
      'A long-acting GHRH analogue that raises growth hormone and IGF-1.'),
    how: both('Imita a la hormona liberadora de hormona del crecimiento y estimula la hipófisis durante varios días.',
      'Mimics growth hormone-releasing hormone and stimulates the pituitary for several days.'),
    use: both('Investigación del eje de la hormona del crecimiento.', 'Research on the growth hormone axis.'),
    evidence: both('En adultos sanos elevó la hormona del crecimiento y el IGF-1 durante días. No se ha demostrado un beneficio clínico y no está aprobado.',
      'In healthy adults it raised growth hormone and IGF-1 for days. No clinical benefit has been shown and it is not approved.'),
  },
  {
    id: 'ipa', name: 'Ipamorelin', title: both('Ipamorelina', 'Ipamorelin'), aliases: ['IPA'], price: 1200,
    category: both('En investigación', 'Investigational'),
    does: both('Secretagogo selectivo que estimula la liberación de hormona del crecimiento.',
      'A selective secretagogue that stimulates growth hormone release.'),
    how: both('Activa el receptor de grelina en la hipófisis. En los primeros estudios tuvo poco efecto sobre el cortisol y la prolactina.',
      'Activates the ghrelin receptor in the pituitary. In early studies it had little effect on cortisol or prolactin.'),
    use: both('Investigación del eje de la hormona del crecimiento. Se evaluó en íleo posoperatorio.',
      'Research on the growth hormone axis. It was evaluated for postoperative ileus.'),
    evidence: both('Los ensayos clínicos no demostraron eficacia suficiente y no está aprobado.',
      'Clinical trials did not show sufficient efficacy and it is not approved.'),
  },
].map(p => ({ ...p, image: `${import.meta.env.BASE_URL}peptides/${p.id}.webp` }))

export type Peptide = typeof PEPTIDES[number]
export const peptideById = (id: string) => PEPTIDES.find(p => p.id === id)

export function searchPeptides(query: string) {
  const normalize = (s: string) => s.normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s-]/g, '')
  const q = normalize(query)
  return PEPTIDES.filter(p => [p.name, p.title.es, p.title.en, ...p.aliases].some(v => normalize(v).includes(q)))
}
