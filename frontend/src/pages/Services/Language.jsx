import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Volume2,
  Search,
  Copy,
  Check,
  Languages
} from 'lucide-react';

export default function Language() {
  const navigate = useNavigate();
  const [targetLang, setTargetLang] = useState('en');
  const [activeCategory, setActiveCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [copiedIndex, setCopiedIndex] = useState(null);

  const categories = ['All', 'Greetings & Basics', 'Market & Shopping', 'Transport & Moto', 'University & School', 'Emergency'];

  const vocabulary = [
    // Greetings & Basics
    { en: 'Hello / Good day', fr: 'Bonjour', sw: 'Habari / Hujambo', rw: 'Muraho', pron: 'moo-RAH-ho', cat: 'Greetings & Basics' },
    { en: 'How are you?', fr: 'Comment allez-vous?', sw: 'Habari gani?', rw: 'Amakuru?', pron: 'ah-mah-KOO-roo', cat: 'Greetings & Basics' },
    { en: "I'm fine / Good", fr: 'Je vais bien', sw: 'Mzuri', rw: 'Ni meza', pron: 'nee MAY-zah', cat: 'Greetings & Basics' },
    { en: 'Thank you very much', fr: 'Merci beaucoup', sw: 'Asante sana', rw: 'Murakoze cyane', pron: 'moo-rah-KOH-zay CHYAH-nay', cat: 'Greetings & Basics' },
    { en: 'Excuse me / Sorry', fr: 'Pardon / Excusez-moi', sw: 'Samahani', rw: 'Mbabarira', pron: 'm-bah-bah-REE-rah', cat: 'Greetings & Basics' },
    { en: 'Yes', fr: 'Oui', sw: 'Ndiyo', rw: 'Yego', pron: 'YAY-go', cat: 'Greetings & Basics' },
    { en: 'No', fr: 'Non', sw: 'Hapana', rw: 'Oya', pron: 'OH-yah', cat: 'Greetings & Basics' },
    { en: 'Goodbye', fr: 'Au revoir', sw: 'Kwaheri', rw: 'Murabeho', pron: 'moo-rah-BAY-ho', cat: 'Greetings & Basics' },

    // Market & Shopping
    { en: 'How much is this?', fr: "C'est combien?", sw: 'Hii ni ngapi?', rw: 'Ni angahe?', pron: 'nee ahn-GAH-hay', cat: 'Market & Shopping' },
    { en: 'It is too expensive!', fr: "C'est trop cher!", sw: 'Ni ghali mno!', rw: 'Birahenze cyane!', pron: 'bee-rah-HEN-zay chyahn-ay', cat: 'Market & Shopping' },
    { en: 'Please reduce the price', fr: 'Baissez le prix svp', sw: 'Punguza bei tafadhali', rw: 'Gabanya igiciro', pron: 'gah-BAHN-yah ee-gee-CHEE-ro', cat: 'Market & Shopping' },
    { en: 'I want to buy water', fr: "Je veux acheter de l'eau", sw: 'Nataka kununua maji', rw: 'Ndashaka amazi', pron: 'n-dah-SHAH-kah ah-MAH-zee', cat: 'Market & Shopping' },
    { en: 'Food', fr: 'Nourriture', sw: 'Chakula', rw: 'Ibiryo', pron: 'ee-BEER-yo', cat: 'Market & Shopping' },
    { en: 'Bread', fr: 'Pain', sw: 'Mkate', rw: 'Umugati', pron: 'oo-moo-GAH-tee', cat: 'Market & Shopping' },

    // Transport & Moto
    { en: 'Where is the bus park/station?', fr: 'Où est la gare?', sw: 'Kituo cha basi kiko wapi?', rw: 'Gare iri he?', pron: 'GAH-ray ee-ree HAY', cat: 'Transport & Moto' },
    { en: 'Stop here (for Moto taxi / Bus)', fr: 'Arrêtez-vous ici', sw: 'Simama hapa', rw: 'Hagarara hano', pron: 'hah-gah-RAH-rah HAH-no', cat: 'Transport & Moto' },
    { en: 'How much is the fare?', fr: "Combien coûte le trajet?", sw: 'Nauli ni kiasi gani?', rw: 'Amafaranga ni angahe?', pron: 'ah-mah-fah-RAHN-gah nee ahn-GAH-hay', cat: 'Transport & Moto' },
    { en: 'Turn right', fr: 'Tournez à droite', sw: 'Pinda kulia', rw: 'Iburyo', pron: 'ee-BOOR-yo', cat: 'Transport & Moto' },
    { en: 'Turn left', fr: 'Tournez à gauche', sw: 'Pinda kushoto', rw: 'Ibumoso', pron: 'ee-boo-MOH-so', cat: 'Transport & Moto' },
    { en: 'Go straight', fr: 'Allez tout droit', sw: 'Nenda moja kwa moja', rw: 'Komeza imbere', pron: 'koh-MAY-zah eem-BAY-ray', cat: 'Transport & Moto' },

    // University & School
    { en: 'University / Campus', fr: 'Université', sw: 'Chuo kikuu', rw: 'Kaminuza', pron: 'kah-mee-NOO-zah', cat: 'University & School' },
    { en: 'Student', fr: 'Étudiant', sw: 'Mwanafunzi', rw: 'Umunyeshuri', pron: 'oo-moo-nyay-SHOO-ree', cat: 'University & School' },
    { en: 'Lecturer / Teacher', fr: 'Professeur', sw: 'Mwalimu', rw: 'Umwarimu', pron: 'oom-wah-REE-moo', cat: 'University & School' },
    { en: 'I am a student at ULK / UR', fr: 'Je suis étudiant', sw: 'Mimi ni mwanafunzi', rw: 'Ndi umunyeshuri', pron: 'n-dee oo-moo-nyay-SHOO-ree', cat: 'University & School' },
    { en: 'Library / Book', fr: 'Livre / Bibliothèque', sw: 'Kitabu', rw: 'Igitabo', pron: 'ee-gee-TAH-bo', cat: 'University & School' },

    // Emergency
    { en: 'Help me please!', fr: "Aidez-moi s'il vous plaît!", sw: 'Nisaidie tafadhali!', rw: 'Ntabara! / Nimfashe!', pron: 'n-tah-BAH-rah / neem-FAH-shay', cat: 'Emergency' },
    { en: 'I am sick / ill', fr: 'Je suis malade', sw: 'Mimi ni mgonjwa', rw: 'Ndarwaye', pron: 'n-dahr-WAH-yay', cat: 'Emergency' },
    { en: 'Hospital', fr: 'Hôpital', sw: 'Hospitali', rw: 'Ibitaro', pron: 'ee-bee-TAH-ro', cat: 'Emergency' },
    { en: 'Police', fr: 'Police', sw: 'Polisi', rw: 'Polisi', pron: 'poh-LEE-see', cat: 'Emergency' },
  ];

  const handleCopy = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const filteredWords = vocabulary.filter((item) => {
    const matchesCat = activeCategory === 'All' || item.cat === activeCategory;
    const matchesSearch =
      item.en.toLowerCase().includes(search.toLowerCase()) ||
      item.rw.toLowerCase().includes(search.toLowerCase()) ||
      item.fr.toLowerCase().includes(search.toLowerCase()) ||
      item.sw.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Services</span>
      </button>

      {/* Header */}
      <div className="bg-gradient-to-r from-purple-700 to-indigo-800 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/20 rounded-2xl">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Learn Basic Kinyarwanda 🗣️</h1>
            <p className="text-xs text-purple-200 mt-0.5">
              Essential conversational phrases for international & newcomer students in Rwanda.
            </p>
          </div>
        </div>
      </div>

      {/* Language Switcher & Category Filter */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Languages className="w-4 h-4 text-purple-600" />
            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
              I speak:
            </span>
            <div className="flex gap-2">
              {[
                { id: 'en', label: 'English' },
                { id: 'fr', label: 'Français' },
                { id: 'sw', label: 'Kiswahili' },
              ].map((l) => (
                <button
                  key={l.id}
                  onClick={() => setTargetLang(l.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                    targetLang === l.id
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search phrase or word..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
            />
          </div>
        </div>

        {/* Categories */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none pt-2 border-t border-slate-100 dark:border-slate-700">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                activeCategory === cat
                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Phrases Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredWords.map((item, idx) => {
          const original = item[targetLang] || item.en;
          return (
            <div
              key={idx}
              className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700 shadow-sm flex items-start justify-between gap-4 group hover:border-purple-200 transition-colors"
            >
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase text-purple-600 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded">
                  {item.cat}
                </span>

                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {original}
                </div>

                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  {item.rw}
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-400 italic">
                  <Volume2 className="w-3.5 h-3.5 text-purple-500" />
                  <span>Pronounce: "{item.pron}"</span>
                </div>
              </div>

              <button
                onClick={() => handleCopy(item.rw, idx)}
                className="p-2 text-slate-400 hover:text-purple-600 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                title="Copy Kinyarwanda"
              >
                {copiedIndex === idx ? (
                  <Check className="w-4 h-4 text-emerald-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
