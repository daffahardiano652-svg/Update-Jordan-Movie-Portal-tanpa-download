import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, Star, Calendar, Info, ArrowLeft, 
  LayoutDashboard, Flame, CalendarClock, Award, 
  Film, PlayCircle, Clock, Heart, Users, X, Sparkles, Play, Quote, Eye, Loader2
} from 'lucide-react';

// --- KONFIGURASI API ---
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/';
const TMDB_API_KEY = '98fecdca9fe94219ffd3ee9428b98633';
const GEMINI_API_KEY = "AIzaSyD2w1ra5500uVy5vqKyNFsWR4FwqOBH-dg"; 

export default function App() {
  const [activeTab, setActiveTab] = useState('home'); 
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [isAISearch, setIsAISearch] = useState(false);
  
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const scrollRef = useRef(null);
  const [upcomingFilter, setUpcomingFilter] = useState('');
  
  const [homeData, setHomeData] = useState({ trending: [], nowPlaying: [] });
  const [categoryData, setCategoryData] = useState([]);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [extraDetails, setExtraDetails] = useState({ cast: [], trailer: null });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showTrailer, setShowTrailer] = useState(false);
  const [showEyeCareModal, setShowEyeCareModal] = useState(false);

  // State untuk Kutipan AI
  const [aiQuote, setAiQuote] = useState({ 
    text: "Menyiapkan rekomendasi terbaik untuk anda...", 
    author: "Jordan AI", 
    category: "Sistem" 
  });

  // Waktu sapaan
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Selamat Pagi";
    if (hour < 15) return "Selamat Siang";
    if (hour < 18) return "Selamat Sore";
    return "Selamat Malam";
  }, []);

  // --- FUNGSI AMBIL KUTIPAN DARIPADA AI ---
  const fetchAIQuote = async () => {
    try {
      const prompt = `Berikan satu kutipan bijak dari film terkenal atau sutradara legendaris. Format JSON murni tanpa markdown: {"text": "...", "author": "...", "category": "..."}. Bahasa Indonesia.`;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });
      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const cleanText = text.replace(/```json/g, '').replace(/```/g, '');
          setAiQuote(JSON.parse(cleanText));
        }
      }
    } catch (e) {
      setAiQuote({ text: "Sinema adalah cermin realitas, diretas oleh imajinasi.", author: "Jordan Cinema", category: "Filosofi Film" });
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setShowEyeCareModal(true), 20 * 60 * 1000); // 20 Menit
    fetchAIQuote();
    return () => clearInterval(timer);
  }, []);

  const [favorites, setFavorites] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('sinemaq_favs');
        return saved ? JSON.parse(saved) : [];
      } catch (e) { return []; }
    }
    return [];
  });

  useEffect(() => {
    if (typeof window !== 'undefined') localStorage.setItem('sinemaq_favs', JSON.stringify(favorites));
  }, [favorites]);

  const toggleFavorite = (movie, e) => {
    if (e) e.stopPropagation();
    setFavorites(prev => {
      const isFav = prev.some(f => f.id === movie.id);
      if (isFav) return prev.filter(f => f.id !== movie.id);
      return [...prev, movie];
    });
  };

  const askGeminiForMovies = async (query) => {
    const prompt = `Pakar film, berikan maksimal 12 judul film yang relevan dengan kriteria atau cerita ini: "${query}". Format JSON array string HANYA judul film. Contoh: ["Film A", "Film B"].`;
    const payload = { contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } };
    let attempt = 0;
    const delays = [1000, 2000, 4000];
    
    while (attempt < delays.length) {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${GEMINI_API_KEY}`, {
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        return text ? JSON.parse(text) : [];
      } catch (error) {
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        attempt++;
      }
    }
    return [];
  };

  const fetchData = async (endpoint, params = {}) => {
    try {
      const url = new URL(`${BASE_URL}${endpoint}`);
      url.searchParams.append('api_key', TMDB_API_KEY);
      url.searchParams.append('language', 'id-ID');
      Object.entries(params).forEach(([key, value]) => url.searchParams.append(key, value));
      const response = await fetch(url.toString());
      return await response.json();
    } catch (err) {
      throw err;
    }
  };

  useEffect(() => {
    setPage(1);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [activeTab, submittedQuery, isAISearch, upcomingFilter]);

  useEffect(() => {
    const loadContent = async () => {
      if (page === 1) setLoading(true); else setLoadingMore(true);
      setError(null);
      try {
        if (activeTab === 'home') {
          const [trendRes, nowRes] = await Promise.all([fetchData('/trending/movie/week'), fetchData('/movie/now_playing', { page })]);
          if (page === 1) setHomeData({ trending: trendRes.results || [], nowPlaying: nowRes.results || [] });
          else setHomeData(prev => ({ ...prev, nowPlaying: [...prev.nowPlaying, ...(nowRes.results || [])] }));
        } else if (activeTab === 'trending') {
          const res = await fetchData('/trending/movie/week', { page });
          if (page === 1) setCategoryData(res.results || []); else setCategoryData(prev => [...prev, ...(res.results || [])]);
        } else if (activeTab === 'upcoming') {
          const today = new Date().toISOString().split('T')[0];
          let endpoint = '/movie/upcoming';
          let params = { page };
          if (upcomingFilter) {
            endpoint = '/discover/movie';
            params = { page, 'primary_release_date.gte': today, 'sort_by': 'popularity.desc', 'with_original_language': upcomingFilter };
          }
          const res = await fetchData(endpoint, params);
          if (page === 1) setCategoryData(res.results || []); else setCategoryData(prev => [...prev, ...(res.results || [])]);
        } else if (activeTab === 'top_rated') {
          const res = await fetchData('/movie/top_rated', { page });
          if (page === 1) setCategoryData(res.results || []); else setCategoryData(prev => [...prev, ...(res.results || [])]);
        } else if (activeTab === 'search' && submittedQuery) {
          if (isAISearch) {
            const titles = await askGeminiForMovies(submittedQuery);
            if (titles && titles.length > 0) {
              const promises = titles.map(async (t) => { 
                const r = await fetchData('/search/movie', { query: t }); 
                return r.results?.[0]; 
              });
              const results = await Promise.all(promises);
              setCategoryData(results.filter(Boolean));
            } else {
              setCategoryData([]);
            }
          } else {
            const res = await fetchData('/search/movie', { query: submittedQuery, page });
            if (page === 1) setCategoryData(res.results || []); else setCategoryData(prev => [...prev, ...(res.results || [])]);
          }
        }
      } catch (err) { 
        setError("Gagal memuat data dari server."); 
      } finally { 
        setLoading(false); 
        setLoadingMore(false); 
      }
    };
    if (['home', 'trending', 'upcoming', 'top_rated', 'search'].includes(activeTab)) loadContent();
  }, [activeTab, page, submittedQuery, isAISearch, upcomingFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSubmittedQuery(searchQuery);
    setActiveTab('search');
  };

  const handleScroll = (e) => {
    const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
    if (scrollHeight - scrollTop <= clientHeight + 100) {
      if (!loading && !loadingMore && !['detail', 'favorites'].includes(activeTab) && page < 500) {
        setPage(prev => prev + 1);
      }
    }
  };

  const handleViewDetail = async (movie) => {
    setLoading(true); 
    setActiveTab('detail'); 
    setSelectedMovie(movie); 
    setShowTrailer(false); 
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
    try {
      const [detailRes, videoRes, creditRes] = await Promise.all([
        fetchData(`/movie/${movie.id}`), 
        fetchData(`/movie/${movie.id}/videos`), 
        fetchData(`/movie/${movie.id}/credits`)
      ]);
      const trailer = videoRes.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube') || videoRes.results?.[0];
      setSelectedMovie(detailRes);
      setExtraDetails({ 
        cast: creditRes.cast?.slice(0, 10) || [], 
        trailer: trailer ? trailer.key : null
      });
    } catch (err) { 
      console.error(err); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div className="flex h-screen bg-[#070b14] text-slate-100 font-sans overflow-hidden selection:bg-emerald-500 selection:text-white">
      {/* SIDEBAR */}
      <aside className="hidden md:flex w-72 bg-[#0d121f] text-slate-300 flex-col border-r border-white/5 h-full shadow-2xl z-20">
        <div className="p-8">
          <div className="flex items-center gap-3 text-emerald-400 font-black text-3xl mb-12 cursor-pointer transition-transform hover:scale-105 active:scale-95" onClick={() => setActiveTab('home')}>
            <div className="bg-emerald-500/20 p-2.5 rounded-2xl shadow-lg shadow-emerald-500/10"><Film size={32} /></div>
            Jordan
          </div>
          <nav className="space-y-2">
            <NavItem icon={<LayoutDashboard size={22}/>} label="Beranda" isActive={activeTab === 'home'} onClick={() => setActiveTab('home')} />
            <NavItem icon={<Flame size={22}/>} label="Lagi Tren" isActive={activeTab === 'trending'} onClick={() => setActiveTab('trending')} />
            <NavItem icon={<CalendarClock size={22}/>} label="Segera Tayang" isActive={activeTab === 'upcoming'} onClick={() => setActiveTab('upcoming')} />
            <NavItem icon={<Award size={22}/>} label="Top Rating" isActive={activeTab === 'top_rated'} onClick={() => setActiveTab('top_rated')} />
            <div className="pt-6 pb-2">
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] px-4">Koleksi Pribadi</p>
            </div>
            <NavItem icon={<Heart size={22}/>} label="Favoritku" isActive={activeTab === 'favorites'} onClick={() => setActiveTab('favorites')} />
          </nav>
        </div>
        
        {/* Quote Automasi Sidebar */}
        <div className="mt-auto p-8 border-t border-white/5 bg-[#0a0e1a]/50 backdrop-blur-md">
           <div className="flex items-center gap-2 mb-3 text-emerald-500/70">
              <Quote size={14} />
              <span className="text-[10px] font-black uppercase tracking-widest">Wawasan Hari Ini</span>
           </div>
           <p className="text-[11px] leading-relaxed italic text-slate-400">"{aiQuote.text}"</p>
           <p className="text-[10px] font-black text-emerald-500 mt-2 uppercase tracking-tighter">— {aiQuote.author}</p>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative bg-[#070b14]">
        <header className="h-24 flex items-center justify-between px-6 md:px-10 bg-[#070b14]/80 backdrop-blur-xl border-b border-white/5 z-10 sticky top-0">
          <div className="md:hidden flex items-center gap-2 text-emerald-500 font-black text-2xl"><Film size={26} /> Jordan</div>
          
          <div className="hidden md:block">
             <h2 className="text-xl font-black text-white">{greeting}, Cinema Lovers</h2>
             <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Pusat Rekomendasi Film Aktif</p>
             </div>
          </div>

          <form onSubmit={handleSearch} className="relative w-full md:w-[450px] flex flex-col gap-1">
            <div className="relative group">
              <input 
                type="text" 
                placeholder="Cari film atau ceritakan suasana hati..." 
                className="w-full bg-[#0d121f] border border-white/5 text-white px-5 py-3 rounded-2xl pl-12 focus:ring-2 focus:ring-emerald-500/50 outline-none transition-all shadow-xl group-hover:bg-[#121828]"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute left-4 top-3.5 text-slate-600 group-hover:text-emerald-500 transition-colors" size={20} />
            </div>
            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-500 ml-2 cursor-pointer hover:text-emerald-400 transition-colors">
              <input type="checkbox" checked={isAISearch} onChange={(e) => setIsAISearch(e.target.checked)} className="accent-emerald-500 w-3.5 h-3.5" />
              <Sparkles size={14} className={isAISearch ? "text-emerald-500" : ""} />
              Gunakan Pencarian Pintar AI
            </label>
          </form>
        </header>

        <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto p-6 md:p-10 pb-28 md:pb-10 custom-scrollbar">
          {loading && activeTab !== 'detail' ? (
            <div className="h-full flex items-center justify-center">
              <div className="relative w-20 h-20">
                 <div className="absolute inset-0 border-t-2 border-emerald-500 rounded-full animate-spin"></div>
                 <div className="absolute inset-2 border-r-2 border-blue-500 rounded-full animate-spin duration-700"></div>
              </div>
            </div>
          ) : error ? (
            <div className="text-center text-red-400 bg-red-500/10 p-8 rounded-3xl border border-red-500/20 backdrop-blur-md max-w-2xl mx-auto mt-20">
               <X className="mx-auto mb-4 text-red-500" size={40} />
               <h3 className="text-xl font-bold mb-2 text-white">Ada Masalah Sistem</h3>
               <p className="text-sm opacity-80">{error}</p>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto space-y-12">
              
              {/* VIEW: HOME */}
              {activeTab === 'home' && (
                <>
                  {homeData.trending[0] && (
                    <div className="relative rounded-[3rem] overflow-hidden shadow-2xl h-[480px] cursor-pointer group" onClick={() => handleViewDetail(homeData.trending[0])}>
                      <img src={`${IMAGE_BASE_URL}original${homeData.trending[0].backdrop_path}`} className="absolute inset-0 w-full h-full object-cover transition-transform duration-[2000ms] group-hover:scale-110" alt="Hero" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#070b14] via-[#070b14]/30 to-transparent"></div>
                      <div className="absolute bottom-0 left-0 p-10 md:p-16 text-white md:w-2/3">
                        <div className="flex items-center gap-3 mb-6 bg-white/10 border border-white/10 w-fit px-4 py-1.5 rounded-full backdrop-blur-md">
                           <Flame size={16} className="text-orange-500 fill-orange-500" />
                           <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white">Trending Pekan Ini</span>
                        </div>
                        <h1 className="text-4xl md:text-7xl font-black mb-8 leading-[1] drop-shadow-2xl italic tracking-tighter">{homeData.trending[0].title}</h1>
                        <button className="bg-white text-[#070b14] px-10 py-5 rounded-3xl font-black flex items-center gap-3 hover:bg-emerald-500 transition-all hover:scale-105 shadow-2xl"><Info size={24} /> Jelajahi Informasi Film</button>
                      </div>
                    </div>
                  )}

                  <section>
                    <div className="flex items-center justify-between mb-10 px-2">
                       <h3 className="text-3xl font-black tracking-tighter italic">Sedang Tayang di Bioskop</h3>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-10">
                      {homeData.nowPlaying.map((m, i) => (
                        <MovieCard key={`h-${m.id}-${i}`} movie={m} isFavorite={favorites.some(f => f.id === m.id)} onToggleFav={(e) => toggleFavorite(m, e)} onClick={() => handleViewDetail(m)} />
                      ))}
                    </div>
                  </section>
                </>
              )}

              {/* VIEW: CATEGORY / SEARCH */}
              {['trending', 'upcoming', 'top_rated', 'search'].includes(activeTab) && (
                <section className="animate-in fade-in slide-in-from-bottom-8 duration-700">
                  <div className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-8 px-4">
                    <div>
                       <h2 className="text-5xl font-black capitalize mb-3 tracking-tighter italic">{activeTab === 'search' ? `Hasil: ${submittedQuery}` : activeTab.replace('_', ' ')}</h2>
                       <p className="text-slate-500 font-medium italic text-lg opacity-70">Jordan menyeleksi rekomendasi terbaik untuk anda.</p>
                    </div>
                    {activeTab === 'upcoming' && (
                      <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                        {[{ l: '🌍 Global', v: '' }, { l: '🇮🇩 Indonesia', v: 'id' }, { l: '🇰🇷 Korea', v: 'ko' }, { l: '🇯🇵 Jepang', v: 'ja' }, { l: '🇺🇸 Barat', v: 'en' }].map(f => (
                          <button key={f.v} onClick={() => setUpcomingFilter(f.v)} className={`px-8 py-3 rounded-2xl text-[11px] font-black whitespace-nowrap transition-all ${upcomingFilter === f.v ? 'bg-emerald-500 text-[#070b14] shadow-2xl shadow-emerald-500/30 scale-105' : 'bg-[#0d121f] text-slate-500 hover:bg-[#121828] border border-white/5'}`}>{f.l}</button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-10">
                    {categoryData.length === 0 ? (
                       <div className="col-span-full py-20 text-center text-slate-500 italic">Tidak ditemukan rekomendasi untuk kriteria tersebut.</div>
                    ) : (
                       categoryData.map((m, i) => (
                         <MovieCard key={`c-${m.id}-${i}`} movie={m} isFavorite={favorites.some(f => f.id === m.id)} onToggleFav={(e) => toggleFavorite(m, e)} onClick={() => handleViewDetail(m)} />
                       ))
                    )}
                  </div>
                </section>
              )}

              {/* VIEW: FAVORITES */}
              {activeTab === 'favorites' && (
                <section className="animate-in fade-in slide-in-from-left-8 duration-700">
                  <div className="mb-12 px-4">
                    <h2 className="text-5xl font-black mb-4 flex items-center gap-5 italic tracking-tighter"><Heart className="fill-red-500 text-red-500 shadow-2xl" size={48} /> Koleksi Pribadi</h2>
                    <p className="text-slate-500 text-lg">Daftar rekomendasi film yang telah Anda simpan.</p>
                  </div>
                  {favorites.length === 0 ? (
                    <div className="text-center py-40 bg-[#0d121f]/50 border border-dashed border-white/5 rounded-[4rem] flex flex-col items-center">
                      <div className="bg-slate-800/30 p-8 rounded-[2rem] mb-6">
                        <Heart size={64} className="text-slate-700" />
                      </div>
                      <p className="text-xl font-bold text-slate-500 italic">Anda belum menyimpan rekomendasi film.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-10">
                      {favorites.map((m, i) => (
                        <MovieCard key={`f-${m.id}-${i}`} movie={m} isFavorite={true} onToggleFav={(e) => toggleFavorite(m, e)} onClick={() => handleViewDetail(m)} />
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* VIEW: DETAIL (PURE INFORMATION & TRAILER ONLY) */}
              {activeTab === 'detail' && selectedMovie && (
                <div className="bg-[#0d121f] rounded-[4rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.5)] border border-white/5 overflow-hidden relative animate-in fade-in slide-in-from-bottom-12 duration-1000">
                  <button onClick={() => setActiveTab('home')} className="absolute top-10 left-10 z-20 bg-white/5 backdrop-blur-2xl p-4 rounded-3xl shadow-2xl hover:bg-emerald-500 hover:text-[#070b14] transition-all active:scale-90"><ArrowLeft size={32} /></button>
                  <div className="flex flex-col lg:flex-row">
                    <div className="lg:w-[450px] h-[650px] lg:h-auto shrink-0 relative overflow-hidden group">
                      <img src={selectedMovie.poster_path ? `${IMAGE_BASE_URL}w500${selectedMovie.poster_path}` : 'https://via.placeholder.com/500x750?text=Poster+Not+Found'} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" alt="Poster" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d121f] via-transparent to-transparent lg:hidden"></div>
                    </div>
                    <div className="flex-1 p-12 md:p-20">
                      <div className="flex flex-wrap items-center gap-5 mb-10">
                        <span className="bg-emerald-500/10 text-emerald-400 px-6 py-2.5 rounded-2xl text-[11px] font-black flex items-center gap-2 border border-emerald-500/20"><Star size={16} className="fill-emerald-500" /> {selectedMovie.vote_average?.toFixed(1)} Rating</span>
                        <span className="bg-white/5 text-slate-300 px-6 py-2.5 rounded-2xl text-[11px] font-black flex items-center gap-2 border border-white/5"><Clock size={16} /> {selectedMovie.runtime} Menit</span>
                        <span className="bg-white/5 text-slate-300 px-6 py-2.5 rounded-2xl text-[11px] font-black border border-white/5 uppercase tracking-widest">{selectedMovie.release_date?.split('-')[0]}</span>
                      </div>
                      <div className="flex items-center justify-between gap-8 mb-6">
                        <h1 className="text-5xl md:text-8xl font-black text-white leading-[0.9] tracking-tighter italic">{selectedMovie.title}</h1>
                        <button onClick={() => toggleFavorite(selectedMovie)} className={`p-6 rounded-[2rem] transition-all shrink-0 shadow-2xl ${favorites.some(f => f.id === selectedMovie.id) ? 'bg-red-500/20 text-red-500 border border-red-500/30' : 'bg-white/5 text-slate-500 hover:text-red-500 border border-white/5 hover:bg-red-500/10'}`}><Heart size={44} className={favorites.some(f => f.id === selectedMovie.id) ? "fill-red-500" : ""} /></button>
                      </div>
                      <p className="text-emerald-500 italic mb-14 font-serif text-2xl opacity-70 tracking-tight leading-relaxed">"{selectedMovie.tagline || 'Sebuah karya sinema yang pantas Anda saksikan.'}"</p>
                      
                      {/* TRAILER BUTTON (NO DOWNLOAD BUTTON) */}
                      {extraDetails.trailer && (
                        <div className="mb-16">
                          <button onClick={() => setShowTrailer(true)} className="bg-white text-[#070b14] px-12 py-5 rounded-3xl font-black flex items-center gap-4 hover:bg-emerald-500 transition-all shadow-[0_20px_50px_rgba(255,255,255,0.1)] hover:scale-105 active:scale-95">
                            <Play size={28} className="fill-current" /> Tonton Trailer Resmi
                          </button>
                        </div>
                      )}

                      <div className="space-y-16">
                        <div>
                          <h3 className="font-black text-3xl mb-6 text-white flex items-center gap-4 italic"><div className="h-8 w-1.5 bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div> Sinopsis Cerita</h3>
                          <p className="text-slate-400 leading-relaxed text-2xl font-medium tracking-tight">{selectedMovie.overview || 'Sinopsis belum tersedia dari database TMDB.'}</p>
                        </div>
                        
                        {extraDetails.cast.length > 0 && (
                          <div>
                            <h3 className="font-black text-3xl mb-8 text-white flex items-center gap-4 italic"><div className="h-8 w-1.5 bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div> Pemeran Utama</h3>
                            <div className="flex gap-8 overflow-x-auto pb-8 no-scrollbar">
                              {extraDetails.cast.map(a => (
                                <div key={a.id} className="min-w-[120px] text-center group/actor">
                                  <img src={a.profile_path ? `${IMAGE_BASE_URL}w185${a.profile_path}` : 'https://via.placeholder.com/185x278?text=Photo'} className="w-24 h-24 rounded-[2rem] object-cover mx-auto mb-4 border-2 border-white/5 shadow-2xl transition-all group-hover/actor:scale-110 group-hover/actor:border-emerald-500/50" alt={a.name} />
                                  <p className="text-[13px] font-black text-white line-clamp-1">{a.name}</p>
                                  <p className="text-[10px] text-slate-500 font-bold mt-1 uppercase tracking-widest">{a.character}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {loadingMore && (
                <div className="flex justify-center py-20">
                  <div className="flex gap-3">
                     <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce delay-0"></div>
                     <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce delay-100"></div>
                     <div className="w-4 h-4 bg-emerald-500 rounded-full animate-bounce delay-200"></div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MOBILE NAV */}
      <nav className="md:hidden fixed bottom-8 left-8 right-8 bg-[#0d121f]/95 backdrop-blur-3xl border border-white/10 flex justify-around p-5 rounded-[2.5rem] z-50 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.8)]">
        <MobileNavItem icon={<LayoutDashboard size={28}/>} label="Beranda" isActive={activeTab === 'home'} onClick={() => setActiveTab('home')} />
        <MobileNavItem icon={<Flame size={28}/>} label="Tren" isActive={activeTab === 'trending'} onClick={() => setActiveTab('trending')} />
        <MobileNavItem icon={<Search size={28}/>} label="Cari" isActive={activeTab === 'search'} onClick={() => setActiveTab('search')} />
        <MobileNavItem icon={<Heart size={28}/>} label="Suka" isActive={activeTab === 'favorites'} onClick={() => setActiveTab('favorites')} />
      </nav>

      {/* MODAL TRAILER */}
      {showTrailer && extraDetails.trailer && (
        <div className="fixed inset-0 z-[100] bg-black/98 backdrop-blur-3xl flex items-center justify-center p-6">
          <button onClick={() => setShowTrailer(false)} className="absolute top-10 right-10 text-white bg-white/5 p-4 rounded-3xl hover:bg-red-600 transition-all active:scale-90"><X size={36} /></button>
          <div className="w-full max-w-[1400px] aspect-video rounded-[3.5rem] overflow-hidden bg-black shadow-2xl border border-white/5 ring-1 ring-emerald-500/10">
            <iframe className="w-full h-full" src={`https://www.youtube.com/embed/${extraDetails.trailer}?autoplay=1`} title="Trailer" frameBorder="0" allowFullScreen></iframe>
          </div>
        </div>
      )}

      {/* MODAL HEALTH GUARD (EYE CARE) */}
      {showEyeCareModal && (
        <div className="fixed inset-0 z-[110] bg-[#070b14]/98 backdrop-blur-2xl flex items-center justify-center p-8 text-center">
           <div className="bg-[#0d121f] w-full max-w-md rounded-[4rem] p-12 border border-emerald-500/20 shadow-[0_0_80px_rgba(16,185,129,0.1)]">
              <Eye size={60} className="text-emerald-500 mx-auto mb-8 animate-pulse" />
              <h2 className="text-3xl font-black text-white italic mb-4">Rehatkan Matamu</h2>
              <p className="text-slate-400 leading-relaxed text-lg mb-10">
                 Anda telah menjelajah layar selama 20 menit. <span className="text-emerald-500 font-bold">Aturan 20-20-20:</span> Alihkan pandangan sejauh 6 meter selama 20 detik agar mata tidak lelah.
              </p>
              <button onClick={() => setShowEyeCareModal(false)} className="w-full bg-emerald-500 text-[#070b14] py-5 rounded-3xl font-black hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 active:scale-95">Selesai Rehat</button>
           </div>
        </div>
      )}
    </div>
  );
}

// --- KOMPONEN PEMBANTU ---
function NavItem({ icon, label, isActive, onClick }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-5 px-8 py-5 rounded-[1.5rem] transition-all font-black text-[13px] uppercase tracking-[0.2em] ${isActive ? 'bg-emerald-500 text-[#070b14] shadow-[0_15px_40px_-5px_rgba(16,185,129,0.4)] scale-[1.05]' : 'text-slate-500 hover:bg-white/5 hover:text-white active:scale-95'}`}>
      <span className={isActive ? 'text-[#070b14]' : 'text-emerald-500/50'}>{icon}</span> {label}
    </button>
  );
}

function MobileNavItem({ icon, label, isActive, onClick }) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 transition-all ${isActive ? 'text-emerald-500 scale-110' : 'text-slate-600 hover:text-slate-400'}`}>
      {icon} <span className="text-[10px] font-black uppercase tracking-tighter mt-1">{label}</span>
    </button>
  );
}

function MovieCard({ movie, onClick, isFavorite, onToggleFav }) {
  const poster = movie.poster_path ? `${IMAGE_BASE_URL}w500${movie.poster_path}` : 'https://via.placeholder.com/500x750?text=Jordan';
  return (
    <div className="group cursor-pointer flex flex-col gap-5 relative animate-in fade-in zoom-in-95 duration-700" onClick={onClick}>
      <div className="relative rounded-[2.5rem] overflow-hidden aspect-[2/3] shadow-[0_30px_60px_-12px_rgba(0,0,0,0.5)] transition-all group-hover:shadow-emerald-500/10 group-hover:-translate-y-4 group-hover:rotate-[1deg]">
        <img src={poster} className="w-full h-full object-cover" alt={movie.title} loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#070b14] via-[#070b14]/20 to-transparent opacity-80"></div>
        <div className="absolute inset-0 bg-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[3px]">
          <div className="bg-white text-[#070b14] rounded-full p-5 shadow-2xl transform scale-0 group-hover:scale-100 transition-transform duration-500 ease-out">
             <Info size={40} className="fill-current" />
          </div>
        </div>
        <div className="absolute top-5 right-5 bg-black/60 backdrop-blur-2xl px-4 py-2 rounded-2xl flex items-center gap-2 text-[11px] font-black border border-white/10 shadow-xl">
          <Star size={14} className="fill-emerald-500 text-emerald-500" /> {movie.vote_average?.toFixed(1)}
        </div>
        <button onClick={onToggleFav} className="absolute top-5 left-5 bg-white/5 backdrop-blur-2xl p-3.5 rounded-2xl border border-white/5 hover:bg-emerald-500 hover:text-[#070b14] transition-all shadow-xl active:scale-90">
          <Heart size={20} className={isFavorite ? "fill-red-500 text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]" : "text-white"} />
        </button>
      </div>
      <div className="px-3">
        <h4 className="font-black text-base line-clamp-1 group-hover:text-emerald-400 transition-colors uppercase tracking-widest mb-1">{movie.title}</h4>
        <p className="text-[10px] text-slate-600 font-black uppercase tracking-[0.3em]">{movie.release_date ? movie.release_date.split('-')[0] : 'Coming Soon'}</p>
      </div>
    </div>
  );
}