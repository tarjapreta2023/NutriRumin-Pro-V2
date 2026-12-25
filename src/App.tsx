import React, { useState, useEffect } from 'react';
import { Animal, Food, DietItem } from './types';
import { INITIAL_FOODS } from './constants';
import { CQBAL_SEED_DATA } from './data/cqbalData';
import Layout from './components/Layout';
import RebanhoPanel from './components/RebanhoPanel';
import FichaPanel from './components/FichaPanel';
import ECCPanel from './components/ECCPanel';
import ArracoamentoLeite from './components/ArracoamentoLeite';
import ArracoamentoCorte from './components/ArracoamentoCorte';
import RelatorioPanel from './components/RelatorioPanel';
import AlimentosPanel from './components/AlimentosPanel';
import { ModalAnimal, ModalEvento } from './components/Modals';
import { auth, signInWithGoogle, db, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [activePanel, setActivePanel] = useState('rebanho');
  const [rebanho, setRebanho] = useState<Animal[]>([]);
  const [lotes, setLotes] = useState<{id: string, nome: string}[]>([]);
  const [foods, setFoods] = useState<Food[]>(INITIAL_FOODS);
  const [selectedAnimalId, setSelectedAnimalId] = useState<string | null>(null);
  
  const [isModalAnimalOpen, setIsModalAnimalOpen] = useState(false);
  const [isModalEventoOpen, setIsModalEventoOpen] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState<Animal | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      console.error("Login error:", err);
      if (err?.code === 'auth/popup-blocked') {
        setAuthError('O navegador bloqueou a janela de autenticação. Por favor, permita pop-ups para fazer login.');
      } else if (err?.code !== 'auth/popup-closed-by-user' && err?.code !== 'auth/cancelled-popup-request') {
        setAuthError(err?.message || 'Não foi possível completar o login com Google.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setRebanho([]);
      setFoods(INITIAL_FOODS);
      return;
    }

    const animalsRef = collection(db, 'users', user.uid, 'animals');
    const unsubscribeAnimals = onSnapshot(animalsRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Animal));
      setRebanho(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/animals`));

    const foodsRef = collection(db, 'users', user.uid, 'foods');
    const unsubscribeFoods = onSnapshot(foodsRef, (snapshot) => {
      const customFoods = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Food));
      const combined = [...INITIAL_FOODS];
      CQBAL_SEED_DATA.forEach(cq => {
        if (!combined.find(f => f.id === cq.id)) combined.push(cq);
      });
      // Add custom foods
      customFoods.forEach(cf => {
        const idx = combined.findIndex(f => f.id === cf.id);
        if (idx !== -1) combined[idx] = cf;
        else combined.push(cf);
      });
      setFoods(combined);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/foods`));

    const lotesRef = collection(db, 'users', user.uid, 'lotes');
    const unsubscribeLotes = onSnapshot(lotesRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as {id: string, nome: string}));
      setLotes(data);
    }, (error) => handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/lotes`));

    return () => {
      unsubscribeAnimals();
      unsubscribeFoods();
      unsubscribeLotes();
    };
  }, [user]);

  const handleAddFood = async (food: Food) => {
    if (!user) return;
    try {
      const foodRef = doc(db, 'users', user.uid, 'foods', food.id);
      await setDoc(foodRef, food);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/foods/${food.id}`);
    }
  };

  const selectedAnimal = rebanho.find(a => a.id === selectedAnimalId) || null;

  const handleAddAnimal = async (animal: Animal) => {
    if (!user) return;
    if (rebanho.find(a => a.brinco === animal.brinco && a.id !== animal.id)) {
      alert('Brinco já cadastrado!');
      return;
    }
    
    try {
      const animalRef = doc(db, 'users', user.uid, 'animals', animal.id);
      const cleanAnimalData = Object.fromEntries(
        Object.entries(animal).filter(([_, v]) => v !== undefined)
      );
      await setDoc(animalRef, { ...cleanAnimalData, updatedAt: new Date().toISOString() });
      setIsModalAnimalOpen(false);
      setEditingAnimal(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/animals/${animal.id}`);
    }
  };

  const handleDeleteAnimal = async (id: string) => {
    if (!user) return;
    if (confirm('Excluir este animal e todos os seus registros?')) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'animals', id));
        if (selectedAnimalId === id) setSelectedAnimalId(null);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/animals/${id}`);
      }
    }
  };

  const handleAddEvent = async (animalId: string, event: any) => {
    if (!user) return;
    const a = rebanho.find(x => x.id === animalId);
    if (!a) return;

    const newEventos = [...(a.eventos || []), event];
    let newStatus = a.status;
    let newEcc = a.ecc;
    let newProd = a.producao;
    let newPeso = a.peso;
    let newPartos = a.partos;

    if (event.tipo === 'parto') {
      newStatus = 'lactando';
      newPartos += 1;
    } else if (event.tipo === 'prenhe' && event.dados?.resultado === 'Positivo') {
      newStatus = 'prenhe';
    } else if (event.tipo === 'seca') {
      newStatus = 'seca';
    } else if (event.tipo === 'ecc') {
      newEcc = event.dados?.ecc;
    } else if (event.tipo === 'producao') {
      newProd = event.dados?.producao;
    } else if (event.tipo === 'pesagem') {
      newPeso = event.dados?.peso;
    }

    try {
      const animalRef = doc(db, 'users', user.uid, 'animals', animalId);
      await updateDoc(animalRef, {
        eventos: newEventos,
        status: newStatus,
        ecc: newEcc,
        producao: newProd,
        peso: newPeso,
        partos: newPartos,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/animals/${animalId}`);
    }
  };

  const handleDeleteEvent = async (animalId: string, eventId: string) => {
    if (!user) return;
    if (confirm('Excluir este registro do histórico?')) {
      const a = rebanho.find(x => x.id === animalId);
      if (!a) return;

      try {
        const animalRef = doc(db, 'users', user.uid, 'animals', animalId);
        await updateDoc(animalRef, {
          eventos: a.eventos.filter(e => e.id !== eventId),
          updatedAt: new Date().toISOString()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/animals/${animalId}`);
      }
    }
  };

  const handleAddLote = async (nome: string) => {
    if (!user || !nome) return;
    try {
      const loteId = nome.replace(/\s+/g, '_').toLowerCase();
      const loteRef = doc(db, 'users', user.uid, 'lotes', loteId);
      await setDoc(loteRef, { nome, updatedAt: new Date().toISOString() });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/lotes/${nome}`);
    }
  };

  const handleDeleteLote = async (id: string) => {
    if (!user) return;
    if (confirm('Excluir este lote? Os animais perderão o vínculo com ele.')) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'lotes', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/lotes/${id}`);
      }
    }
  };

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4 shadow-lg shadow-emerald-500/20"></div>
          <p className="font-mono text-emerald-400 font-bold uppercase tracking-widest text-xs">Carregando NutriRumin Pro...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
        {/* Background decorative soft glow */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="bg-white rounded-3xl p-8 sm:p-10 max-w-md w-full shadow-2xl border border-slate-100 text-center relative z-10 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 bg-gradient-to-tr from-emerald-600 to-emerald-400 rounded-2xl flex items-center justify-center text-3xl shadow-xl shadow-emerald-600/30 mx-auto mb-5 text-white">
            🐄
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/60 text-emerald-800 text-[11px] font-mono font-bold uppercase tracking-wider mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Pecuária de Precisão
          </div>
          <h1 className="text-slate-900 text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">NutriRumin Pro</h1>
          <p className="text-slate-600 text-sm mb-8 leading-relaxed">
            Gestão zootécnica inteligente, avaliação de ECC por visão computacional e formulação de dietas NASEM/NRC.
          </p>

          <button 
            id="btn-google-login"
            disabled={isLoggingIn}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white py-3.5 px-4 rounded-2xl font-bold text-sm transition-all shadow-lg shadow-slate-900/20 disabled:opacity-60 disabled:cursor-not-allowed group"
          >
            {isLoggingIn ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Autenticando com Google...</span>
              </>
            ) : (
              <>
                <img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="Google" />
                <span>Continuar com Google</span>
              </>
            )}
          </button>
          {authError && (
            <div className="mt-3.5 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs text-center font-medium">
              {authError}
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-center gap-3 text-[11px] text-slate-400 font-mono">
            <span>NRC 2021</span>
            <span>·</span>
            <span>BR-CORTE 3.0</span>
            <span>·</span>
            <span>CQBAL 4.0</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Layout 
      activePanel={activePanel} 
      setActivePanel={setActivePanel}
      rebanhoCount={rebanho.length}
      rebanho={rebanho}
      selectedAnimalId={selectedAnimalId}
      onSelectAnimal={(id) => setSelectedAnimalId(id)}
      onAddAnimal={() => { setEditingAnimal(null); setIsModalAnimalOpen(true); }}
      user={user}
    >
      {activePanel === 'rebanho' && (
        <RebanhoPanel 
          rebanho={rebanho} 
          lotes={lotes}
          onAddLote={handleAddLote}
          onDeleteLote={handleDeleteLote}
          onSelectAnimal={(id) => { setSelectedAnimalId(id); setActivePanel('ficha'); }}
          onAddAnimal={() => { setEditingAnimal(null); setIsModalAnimalOpen(true); }}
          selectedAnimalId={selectedAnimalId}
        />
      )}
      {activePanel === 'ficha' && (
        <FichaPanel 
          animal={selectedAnimal} 
          onAddEvent={() => setIsModalEventoOpen(true)}
          onEdit={() => { setEditingAnimal(selectedAnimal); setIsModalAnimalOpen(true); }}
          onDelete={() => selectedAnimal && handleDeleteAnimal(selectedAnimal.id)}
          onDeleteEvent={(eventId) => selectedAnimal && handleDeleteEvent(selectedAnimal.id, eventId)}
          onNavigateToDiet={() => setActivePanel('arracoa-leite')}
          onNavigateToECC={() => setActivePanel('ecc')}
        />
      )}
      {activePanel === 'ecc' && (
        <ECCPanel 
          rebanho={rebanho} 
          onSaveECC={(aid, event) => handleAddEvent(aid, event)}
        />
      )}
      {activePanel === 'arracoa-leite' && (
        <ArracoamentoLeite 
          rebanho={rebanho} 
          foods={foods} 
          initialAnimalId={selectedAnimalId}
          onAddFood={handleAddFood}
        />
      )}
      {activePanel === 'arracoa-corte' && (
        <ArracoamentoCorte 
          rebanho={rebanho} 
          foods={foods} 
          onAddFood={handleAddFood}
        />
      )}
      {activePanel === 'relatorio' && (
        <RelatorioPanel rebanho={rebanho} />
      )}
      {activePanel === 'alimentos' && (
        <AlimentosPanel foods={foods} setFoods={setFoods} />
      )}

      {isModalAnimalOpen && (
        <ModalAnimal 
          onClose={() => setIsModalAnimalOpen(false)} 
          onSave={handleAddAnimal}
          editingAnimal={editingAnimal}
          lotes={lotes}
        />
      )}
      {isModalEventoOpen && selectedAnimal && (
        <ModalEvento 
          animal={selectedAnimal}
          onClose={() => setIsModalEventoOpen(false)}
          onSave={(event) => handleAddEvent(selectedAnimal.id, event)}
        />
      )}
    </Layout>
  );
}
