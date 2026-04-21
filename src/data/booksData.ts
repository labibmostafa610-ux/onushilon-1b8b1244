export interface Book {
  id: string;
  subject: string;
  paper?: string;
  fullTitle: string;
  color: string;
  pdf_url: string;
}

export const books: Book[] = [
  {
    id: "bangla-1",
    subject: "বাংলা",
    paper: "১ম পত্র",
    fullTitle: "বাংলা ১ম পত্র",
    color: "var(--chart-5)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1sMOAFTqNUdtYAakNimg0d-zlWP2BuqHP",
  },
  {
    id: "bangla-2",
    subject: "বাংলা",
    paper: "২য় পত্র",
    fullTitle: "বাংলা ২য় পত্র",
    color: "var(--chart-5)",
    pdf_url: "#",
  },
  {
    id: "english-1",
    subject: "ইংরেজি",
    paper: "১ম পত্র",
    fullTitle: "ইংরেজি ১ম পত্র",
    color: "var(--chart-2)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1NScpTywj8B1OGTJ9ZuMKnC7dFEsUxMmr",
  },
  {
    id: "english-2",
    subject: "ইংরেজি",
    paper: "২য় পত্র",
    fullTitle: "ইংরেজি ২য় পত্র",
    color: "var(--chart-2)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1CWLqwbSJX8N_ABqgN482MLRKfyeoTYqf",
  },
  {
    id: "physics-1",
    subject: "পদার্থবিজ্ঞান",
    paper: "১ম পত্র",
    fullTitle: "পদার্থবিজ্ঞান ১ম পত্র",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1Npybnjn5SV7CvEe8WT675s675X1geV-j",
  },
  {
    id: "physics-2",
    subject: "পদার্থবিজ্ঞান",
    paper: "২য় পত্র",
    fullTitle: "পদার্থবিজ্ঞান ২য় পত্র",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1ApwK6eneEmDBP6DLcDLjgL15OAwZdXxO",
  },
  {
    id: "math-1",
    subject: "উচ্চতর গণিত",
    paper: "১ম পত্র",
    fullTitle: "উচ্চতর গণিত ১ম পত্র",
    color: "var(--chart-3)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1OeWgO2uTA4XhKTCwrXFcp6XRQ7buAtiY",
  },
  {
    id: "math-2",
    subject: "উচ্চতর গণিত",
    paper: "২য় পত্র",
    fullTitle: "উচ্চতর গণিত ২য় পত্র",
    color: "var(--chart-3)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1yeVAoyW4v4H1F4T7OSsIK_DJ4AyKopgD",
  },
  {
    id: "chemistry-1",
    subject: "রসায়ন",
    paper: "১ম পত্র",
    fullTitle: "রসায়ন ১ম পত্র",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=10rcCLI-C_pcRIqewk5ExA8MR4TrCiTdM",
  },
  {
    id: "chemistry-2",
    subject: "রসায়ন",
    paper: "২য় পত্র",
    fullTitle: "রসায়ন ২য় পত্র",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1tJNqXS1C7BmDhPqBLJnbzfqDtFsEA0th",
  },
  {
    id: "ict",
    subject: "আইসিটি",
    fullTitle: "আইসিটি (ICT)",
    color: "var(--chart-2)",
    pdf_url: "#",
  },
  {
    id: "biology-1",
    subject: "জীববিজ্ঞান",
    paper: "১ম পত্র",
    fullTitle: "জীববিজ্ঞান ১ম পত্র",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1nnuALjtB-3VHukHy-ml9NECoA_HQJpSX",
  },
  {
    id: "biology-2",
    subject: "জীববিজ্ঞান",
    paper: "২য় পত্র",
    fullTitle: "জীববিজ্ঞান ২য় পত্র",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=141HcjADX8cs8evWPmi63y086weFpsQxC",
  },
];

export const medicalBooks: Book[] = [
  {
    id: "med-biology-1",
    subject: "জীববিজ্ঞান",
    paper: "১ম পত্র",
    fullTitle: "Retina Digest — Biology 1st Paper",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1H4rnEvjCvLuu7CBBTOPoYF0950dVZr_V",
  },
  {
    id: "med-biology-2",
    subject: "জীববিজ্ঞান",
    paper: "২য় পত্র",
    fullTitle: "Retina Digest — Biology 2nd Paper",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1nAGa_U3by4CbJ2REGUxra_Crv9517ewD",
  },
  {
    id: "med-physics-1",
    subject: "পদার্থবিজ্ঞান",
    paper: "১ম পত্র",
    fullTitle: "Retina Digest — Physics 1st Paper",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1huc2SEOlsygUN0-nL0vxoW-xjkj14v2N",
  },
  {
    id: "med-physics-2",
    subject: "পদার্থবিজ্ঞান",
    paper: "২য় পত্র",
    fullTitle: "Retina Digest — Physics 2nd Paper",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1yjwFrkl5TOW4nQRiQbm1-NoQXylBNXrq",
  },
  {
    id: "med-english",
    subject: "ইংরেজি",
    paper: "Grammar",
    fullTitle: "Master — English Grammar",
    color: "var(--chart-2)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1GENhZYp6_PneE4nmlkTFXUrhubqqxiC7",
  },
];

export const engineeringBooks: Book[] = [
  {
    id: "eng-physics-1",
    subject: "পদার্থবিজ্ঞান",
    paper: "১ম পত্র",
    fullTitle: "Engineering Concept Book — Physics 1st Paper",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=12JnZBCu-K-xK6bQxlnnlDW6ouZntsaCb",
  },
  {
    id: "eng-physics-2",
    subject: "পদার্থবিজ্ঞান",
    paper: "২য় পত্র",
    fullTitle: "Engineering Concept Book — Physics 2nd Paper",
    color: "var(--chart-4)",
    pdf_url: "https://drive.google.com/uc?export=download&id=12bXfXaSh-_KXLMwPBrmZBqtDx5nY2w-x",
  },
  {
    id: "eng-chemistry",
    subject: "রসায়ন",
    paper: "মাস্টার Q.B.",
    fullTitle: "Engineering Master Question Bank — Chemistry",
    color: "var(--chart-1)",
    pdf_url: "https://drive.google.com/uc?export=download&id=1vuxVeHyL-ioMPC0OTSiPyYasKMKTpZyw",
  },
  {
    id: "eng-math-1",
    subject: "উচ্চতর গণিত",
    paper: "১ম পত্র",
    fullTitle: "Engineering Concept Book — Higher Math 1st Paper",
    color: "var(--chart-3)",
    pdf_url: "https://drive.google.com/uc?export=download&id=14tTw933kGhYK-yoKExqffYbYSoNH9ZNV",
  },
  {
    id: "eng-math-2",
    subject: "উচ্চতর গণিত",
    paper: "২য় পত্র",
    fullTitle: "Engineering Concept Book — Higher Math 2nd Paper",
    color: "var(--chart-3)",
    pdf_url: "https://drive.google.com/uc?export=download&id=15vjgVVrN8rVL0bf0kWadQcdrRDp2a65J",
  },
];
