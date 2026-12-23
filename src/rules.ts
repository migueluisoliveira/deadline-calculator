// The rules, as data. Each one stands next to its article and a short quote from it.
// test/rules.test.ts looks up every quote in law/articles.json.

import type { Length, Way } from "./count.ts";

/** An article and its own words. */
export interface Source {
  article: string;
  quote: string;
}

/** A fact that can make the end earlier. Without an answer there's no date. */
export interface Question extends Source {
  fact: string;
  ask: string;
  yes: { length?: Length; urgent?: true; cantSay?: string };
}

/** A fact that can only make the end later. Without it there's a date and a note. */
export interface Extra extends Source {
  fact: string;
  note: string;
  values: Record<string, { days?: number; double?: true }>;
  /** Only for events from this day on. */
  since?: string;
}

/** A second period that runs from another day. The one that ends first counts. */
export interface SecondPeriod extends Source {
  fact: string;
  ask: string;
  length: Length;
}

export interface Rule extends Source {
  id: string;
  name: string;
  /** What the event date is. */
  event: string;
  way: Way;
  length: Length;
  questions: Question[];
  extras: Extra[];
  second?: SecondPeriod;
  /** Things that can only make the end later and that this tool doesn't work out. */
  notes: string[];
  whyDisputed?: string;
  /** Events before this day can't be answered, and why. */
  since?: { day: string; why: string };
  /** The article that allows three more working days with a fine, or why none are given. */
  late: { article: string } | { none: string };
}

const days = (n: number): Length => ({ n, unit: "days" });
const months = (n: number): Length => ({ n, unit: "months" });
const years = (n: number): Length => ({ n, unit: "years" });

const LIMITATION =
  "The end is in the court holidays. The STJ let a limitation period end there (14 February 1996, 22 September 2004), " +
  "and the STA agrees (28 November 2007). The parties in the 2004 case also cite an STJ ruling of 1999 that moved it to after them.";
const URGENT_ACTION =
  "The end is in the court holidays, and cases of this kind are urgent. Inside an urgent case the end doesn't move " +
  "(STJ 1/2021). No ruling read here says whether that also holds for the deadline to start one.";

const NOT_IN_COURT = "The three late days belong to deadlines inside a court case. This isn't one (Relação de Lisboa, 10 July 2025).";
const INTERRUPTED = "This holds if nothing interrupted or suspended the period. The tool doesn't work that out.";

const ELECTRONIC =
  "A lawyer who is notified electronically counts as notified on the third day after it was sent, or the next working day " +
  "(CPC 248(1)). That's then the event date. Entering the day it was sent gives a date that's too early, not too late.";

const urgent = (ask: string, source: Source): Question => ({ fact: "urgent", ask, yes: { urgent: true }, ...source });
const CIVIL_URGENT = urgent("Does the law call this kind of case urgent?", {
  article: "CPC 138(1)",
  quote: "salvo se a sua duração for igual ou superior a seis meses ou se tratar de atos a praticar em processos que a lei considere urgentes",
});
const CRIMINAL_URGENT = urgent("Is it a case that runs in the court holidays, for example because someone is detained?", {
  article: "CPP 104(2)",
  quote: "Correm em férias os prazos relativos a processos nos quais devam praticar-se os actos referidos nas alíneas a) a e) do n.º 2 do artigo anterior.",
});
const SHORTER: Question = {
  fact: "shorter-period",
  ask: "Does the law set a shorter period for this claim, like the 2 years in CC 317?",
  article: "CC 317",
  quote: "Prescrevem no prazo de dois anos",
  yes: { cantSay: "The shorter period counts. Find its article first." },
};
const CONSUMER: Question = {
  fact: "consumer",
  ask: "Did a consumer buy it from a business?",
  article: "CC 916(1)",
  quote: "O comprador deve denunciar ao vendedor o vício ou a falta de qualidade da coisa",
  yes: { cantSay: "Consumer purchases have their own law (DL 84/2021), which hasn't been read for this tool." },
};

const recorded = (source: Source): Extra => ({
  fact: "recorded-evidence",
  note: "If the appeal asks to look at recorded evidence again, there are 10 more days",
  values: { yes: { days: 10 } },
  ...source,
});

const NO_OLDER_TEXT = (law: string) => ({
  day: "2020-01-01",
  why: `The text read here comes from a law of September 2019 (${law}). The period before it wasn't checked and could be shorter.`,
});

export const RULES: Rule[] = [
  {
    id: "defence",
    name: "Defence in an ordinary civil case",
    event: "the day of service",
    way: "court",
    length: days(30),
    article: "CPC 569(1)",
    quote: "O réu pode contestar no prazo de 30 dias a contar da citação, começando o prazo a correr desde o termo da dilação, quando a esta houver lugar",
    questions: [
      {
        fact: "special-case",
        ask: "Is it a special or urgent case, like a DL 269/98 payment claim, a provisional measure, or a labour or administrative case?",
        article: "DL 269/98, annex art. 1(2)",
        quote: "O réu é citado para contestar no prazo de 15 dias, se o valor da acção não exceder a alçada do tribunal de 1.ª instância, ou no prazo de 20 dias, nos restantes casos.",
        yes: { cantSay: "Those cases have their own time to answer, and it can be shorter than 30 days." },
      },
    ],
    extras: [
      {
        fact: "service",
        note: "Service in another court district adds 5 days, between the mainland and the islands or between islands 15, abroad 30",
        article: "CPC 245(3)",
        quote: "Quando o réu haja sido citado para a causa no estrangeiro, a citação haja sido edital, se verifique o caso do n.º 5 do artigo 229.º ou do n.º 11 do artigo 246.º, a dilação é de 30 dias",
        values: { elsewhere: { days: 5 }, islands: { days: 15 }, abroad: { days: 30 } },
      },
      {
        fact: "service-other-person",
        note: "If somebody else accepted the papers for the defendant, there are 5 more days",
        article: "CPC 245(1)",
        quote: "Ao prazo de defesa do citando acresce uma dilação de cinco dias quando: a) A citação tenha sido realizada em pessoa diversa do réu",
        values: { yes: { days: 5 } },
      },
    ],
    notes: ["With several defendants, each may answer until the last one's deadline ends (CPC 569(2))."],
    late: { article: "CPC 139(5)" },
  },
  {
    id: "civil-appeal",
    name: "Appeal in a civil case, also to the Supreme Court",
    event: "the day the decision was notified",
    way: "court",
    length: days(30),
    article: "CPC 638(1)",
    quote: "O prazo para a interposição do recurso é de 30 dias e conta-se a partir da notificação da decisão, reduzindo-se para 15 dias nos processos urgentes e nos casos previstos no n.º 2 do artigo 644.º e no artigo 677.º.",
    questions: [
      { ...CIVIL_URGENT, yes: { urgent: true, length: days(15) } },
      {
        fact: "listed-decision",
        ask: "Is it one of the decisions listed in CPC 644(2) or 677?",
        article: "CPC 638(1)",
        quote: "reduzindo-se para 15 dias nos processos urgentes e nos casos previstos no n.º 2 do artigo 644.º e no artigo 677.º",
        yes: { length: days(15) },
      },
    ],
    extras: [recorded({ article: "CPC 638(7)", quote: "Se o recurso tiver por objeto a reapreciação da prova gravada, ao prazo de interposição e de resposta acrescem 10 dias." })],
    notes: [ELECTRONIC],
    late: { article: "CPC 139(5)" },
  },
  {
    id: "enforcement-opposition",
    name: "Opposition to enforcement",
    event: "the day of service",
    way: "court",
    length: days(20),
    article: "CPC 728(1)",
    quote: "O executado pode opor-se à execução por embargos no prazo de 20 dias a contar da citação.",
    questions: [CIVIL_URGENT],
    extras: [],
    notes: ["Depending on where and how the papers were served, extra days can come on top (CPC 245)."],
    late: { article: "CPC 139(5)" },
  },
  {
    id: "civil-general",
    name: "Anything in a civil case that has no period of its own",
    event: "the day of the notification",
    way: "court",
    length: days(10),
    article: "CPC 149(1)",
    quote: "Na falta de disposição especial, é de 10 dias o prazo para as partes requererem qualquer ato ou diligência",
    questions: [CIVIL_URGENT],
    extras: [],
    notes: [ELECTRONIC],
    late: { article: "CPC 139(5)" },
  },
  {
    id: "payment-order-opposition",
    name: "Opposition to a payment order",
    event: "the day the payment order was notified",
    way: "court",
    length: days(15),
    article: "DL 269/98, annex art. 12(1)",
    quote: "para, em 15 dias, pagar ao requerente a quantia pedida, acrescida da taxa de justiça por ele paga, ou para deduzir oposição à pretensão",
    questions: [],
    extras: [],
    notes: ["No extra days for service are added: the law says \"sem qualquer dilação\" (DL 269/98, art. 4). A search summary mentions a ruling that added 5. It wasn't read."],
    late: { none: "No ruling was read on whether the three late days hold for payment orders." },
  },
  {
    id: "criminal-appeal",
    name: "Appeal in a criminal case",
    event: "the day of the notification, or the day a judgment was deposited at the court office",
    way: "court",
    length: days(30),
    article: "CPP 411(1)",
    quote: "O prazo para interposição de recurso é de 30 dias e conta-se: a) A partir da notificação da decisão; b) Tratando-se de sentença, do respectivo depósito na secretaria",
    questions: [CRIMINAL_URGENT],
    extras: [
      {
        fact: "very-complex",
        note: "If the case was declared exceptionally complex, the period for appealing a final decision doubles",
        article: "CPP 107(6)",
        quote: "Quando o procedimento se revelar de excecional complexidade",
        values: { yes: { double: true } },
        since: "2026-09-01",
      },
    ],
    notes: [],
    late: { article: "CPP 107-A" },
  },
  {
    id: "criminal-general",
    name: "Anything in a criminal case that has no period of its own",
    event: "the day of the notification",
    way: "court",
    length: days(10),
    article: "CPP 105(1)",
    quote: "Salvo disposição legal em contrário, é de 10 dias o prazo para a prática de qualquer acto processual.",
    questions: [CRIMINAL_URGENT],
    extras: [],
    notes: [],
    late: { article: "CPP 107-A" },
  },
  {
    id: "labour-appeal",
    name: "Appeal in a labour case",
    event: "the day the decision was notified",
    way: "court",
    length: days(30),
    article: "CPT 80(1)",
    quote: "O prazo de interposição do recurso de apelação ou de revista é de 30 dias.",
    questions: [
      {
        ...urgent("Is it one of the urgent cases in CPT 26(1)? Dismissal and accidents at work are.", {
          article: "CPT 26(1)",
          quote: "Têm natureza urgente: a) A ação de impugnação da regularidade e licitude do despedimento",
        }),
        yes: { urgent: true, length: days(15) },
      },
      {
        fact: "listed-decision",
        ask: "Is it one of the decisions listed in CPT 79-A(2) or (5), or in CPC 671(2) or (4)?",
        article: "CPT 80(2)",
        quote: "Nos processos com natureza urgente, bem como nos casos previstos nos n.os 2 e 5 do artigo 79.º-A do presente Código e nos casos previstos nos n.os 2 e 4 do artigo 671.º do Código de Processo Civil, o prazo para a interposição de recurso é de 15 dias.",
        yes: { length: days(15) },
      },
    ],
    extras: [recorded({ article: "CPT 80(3)", quote: "Se o recurso tiver por objeto a reapreciação da prova gravada, aos prazos referidos na parte final dos números anteriores acrescem 10 dias." })],
    notes: [ELECTRONIC],
    since: NO_OLDER_TEXT("Lei 107/2019"),
    late: { article: "CPC 139(5), through CPT 1(2)(a)" },
  },
  {
    id: "administrative-appeal",
    name: "Appeal in an administrative case",
    event: "the day the decision was notified",
    way: "court",
    length: days(30),
    article: "CPTA 144(1)",
    quote: "O prazo para a interposição de recurso é de 30 dias e conta-se a partir da notificação da decisão recorrida.",
    questions: [
      {
        ...urgent("Is it an urgent case (CPTA 36), like a tender, an election or a provisional measure?", {
          article: "CPTA 147(1)",
          quote: "Nos processos urgentes, os recursos são interpostos no prazo de 15 dias",
        }),
        yes: { urgent: true, length: days(15) },
      },
    ],
    extras: [recorded({ article: "CPTA 144(4)", quote: "Se o recurso tiver por objeto a reapreciação da prova gravada, ao prazo de interposição e de resposta acrescem 10 dias." })],
    notes: [ELECTRONIC],
    late: { article: "CPC 139(5), through CPTA 1" },
  },
  {
    id: "dismissal",
    name: "Challenge a dismissal",
    event: "the day the dismissal letter was received or, if later, the day the contract ended",
    way: "go-to-court-disputed",
    length: days(60),
    article: "CT 387(2)",
    quote: "no prazo de 60 dias, contados a partir da recepção da comunicação de despedimento ou da data de cessação do contrato, se posterior",
    questions: [],
    extras: [],
    notes: [],
    whyDisputed: URGENT_ACTION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "collective-dismissal",
    name: "Challenge a collective dismissal",
    event: "the day the contract ended",
    way: "go-to-court-disputed",
    length: months(6),
    article: "CT 388(2)",
    quote: "A acção de impugnação do despedimento colectivo deve ser intentada no prazo de seis meses contados da data da cessação do contrato.",
    questions: [],
    extras: [],
    notes: [],
    whyDisputed: URGENT_ACTION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "administrative-act",
    name: "Challenge an administrative act",
    event: "the day the act was notified",
    way: "go-to-court",
    length: months(3),
    article: "CPTA 58(1)(b)",
    quote: "Três meses, nos restantes casos.",
    questions: [
      {
        fact: "urgent",
        ask: "Is it about an election, a mass procedure, a tender or another urgent case (CPTA 36)?",
        article: "CPTA 36(1)",
        quote: "têm caráter urgente os processos relativos a: a) Contencioso eleitoral, com o âmbito definido neste Código; b) Procedimentos de massa",
        yes: { cantSay: "Those have their own, shorter periods. For tenders there's the rule \"tender\"." },
      },
    ],
    extras: [],
    notes: ["An act that's void can be challenged at any time, and some delays are excused (CPTA 58(1) and (3)). The tool doesn't work that out."],
    since: NO_OLDER_TEXT("Lei 118/2019"),
    late: { none: NOT_IN_COURT },
  },
  {
    id: "tender",
    name: "Challenge a decision in a public tender",
    event: "the day the decision was notified",
    way: "go-to-court-disputed",
    length: months(1),
    article: "CPTA 101",
    quote: "Os processos do contencioso pré-contratual devem ser intentados no prazo de um mês",
    questions: [],
    extras: [],
    notes: [],
    whyDisputed: URGENT_ACTION + " CPTA 101 points to paragraph 3 of CPTA 58, while the rule that moves the end is in paragraph 2.",
    late: { none: NOT_IN_COURT },
  },
  {
    id: "labour-claims",
    name: "Claims from an employment contract",
    event: "the day the contract ended",
    way: "go-to-court-disputed",
    length: years(1),
    article: "CT 337(1)",
    quote: "prescreve decorrido um ano a partir do dia seguinte àquele em que cessou o contrato de trabalho",
    questions: [],
    extras: [],
    notes: [
      "The law counts the year from the day after the contract ended. The STJ read that as one day later than the date shown (13 March 1991).",
      INTERRUPTED,
    ],
    whyDisputed: LIMITATION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "damages",
    name: "Damages outside a contract",
    event: "the day the injured person learned of their right",
    way: "go-to-court-disputed",
    length: years(3),
    article: "CC 498(1)",
    quote: "O direito de indemnização prescreve no prazo de três anos, a contar da data em que o lesado teve conhecimento do direito que lhe compete",
    questions: [],
    extras: [],
    second: {
      fact: "harm",
      ask: "On which day did the harm happen?",
      length: years(20),
      article: "CC 498(1)",
      quote: "sem prejuízo da prescrição ordinária se tiver decorrido o respectivo prazo a contar do facto danoso",
    },
    notes: ["If the act is also a crime with a longer limitation period, that longer one counts (CC 498(3)).", INTERRUPTED],
    whyDisputed: LIMITATION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "limitation-general",
    name: "General limitation period",
    event: "the day the right could first be used",
    way: "go-to-court-disputed",
    length: years(20),
    article: "CC 309",
    quote: "O prazo ordinário da prescrição é de vinte anos.",
    questions: [SHORTER],
    extras: [],
    notes: [INTERRUPTED],
    whyDisputed: LIMITATION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "limitation-periodic",
    name: "Rent, interest and other payments that come back regularly",
    event: "the day the payment was due",
    way: "go-to-court-disputed",
    length: years(5),
    article: "CC 310",
    quote: "Prescrevem no prazo de cinco anos",
    questions: [SHORTER],
    extras: [],
    notes: [INTERRUPTED],
    whyDisputed: LIMITATION,
    late: { none: NOT_IN_COURT },
  },
  {
    id: "defect-goods",
    name: "Report a defect in goods to the seller",
    event: "the day the defect was found",
    way: "other",
    length: days(30),
    article: "CC 916(2)",
    quote: "A denúncia será feita até trinta dias depois de conhecido o defeito e dentro de seis meses após a entrega da coisa.",
    questions: [CONSUMER],
    extras: [],
    second: {
      fact: "delivery",
      ask: "On which day was it delivered?",
      length: months(6),
      article: "CC 916(2)",
      quote: "dentro de seis meses após a entrega da coisa",
    },
    notes: ["If the seller deceived the buyer, no report is needed (CC 916(1))."],
    late: { none: NOT_IN_COURT },
  },
  {
    id: "defect-building",
    name: "Report a defect in a building or land to the seller",
    event: "the day the defect was found",
    way: "other",
    length: years(1),
    article: "CC 916(3)",
    quote: "Os prazos referidos no número anterior são, respectivamente, de um e de cinco anos, caso a coisa vendida seja um imóvel.",
    questions: [CONSUMER],
    extras: [],
    second: {
      fact: "delivery",
      ask: "On which day was it handed over?",
      length: years(5),
      article: "CC 916(3)",
      quote: "respectivamente, de um e de cinco anos",
    },
    notes: ["If the seller deceived the buyer, no report is needed (CC 916(1))."],
    late: { none: NOT_IN_COURT },
  },
];

/** Asked for often, and not answered: why, and what to read. */
export const NOT_ANSWERED: Record<string, { why: string; read: string }> = {
  "crime-limitation": {
    why: "It depends on what happened in the case (what interrupts and suspends it) and on a list of crimes.",
    read: "CP 118 to 121",
  },
  "notice-period": { why: "It's counted backwards from the end of the contract.", read: "CT 363, 371, 400 and 401" },
  "consumer-goods": { why: "The official text wasn't read for this tool.", read: "DL 84/2021" },
  tax: { why: "Tax deadlines have their own rules, which weren't read for this tool.", read: "LGT and CPPT" },
};
