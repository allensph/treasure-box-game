import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Button } from './components/ui/button';
import { AuthScreen } from './components/AuthScreen';
import { PlayerBar } from './components/PlayerBar';
import * as api from './api';
import closedChest from './assets/treasure_closed.png';
import treasureChest from './assets/treasure_opened.png';
import skeletonChest from './assets/treasure_opened_skeleton.png';
import keyCursor from './assets/key.png';
import chestOpenSound from './audios/chest_open.mp3';
import evilLaughSound from './audios/chest_open_with_evil_laugh.mp3';

interface Box {
  id: number;
  isOpen: boolean;
  hasTreasure: boolean;
}

export default function App() {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [score, setScore] = useState(0);
  const [gameEnded, setGameEnded] = useState(false);
  // undefined: still deciding (loading or auth screen); null: guest.
  const [player, setPlayer] = useState<api.User | null | undefined>(undefined);
  const [checkingSession, setCheckingSession] = useState(true);
  const [summary, setSummary] = useState<api.ScoreSummary | null>(null);
  const [accountError, setAccountError] = useState('');
  // Bumped on every player change so late responses for the previous player are ignored.
  const playerVersion = useRef(0);

  const initializeGame = () => {
    // Randomly assign treasure to one box
    const treasureBoxIndex = Math.floor(Math.random() * 3);
    const newBoxes: Box[] = Array.from({ length: 3 }, (_, index) => ({
      id: index,
      isOpen: false,
      hasTreasure: index === treasureBoxIndex,
    }));
    
    setBoxes(newBoxes);
    setScore(0);
    setGameEnded(false);
  };

  // Applies a score request's result, unless the player changed while it was in flight.
  const showScores = async (scoresRequest: Promise<api.ScoreSummary>, failureMessage: string) => {
    const version = playerVersion.current;
    try {
      const result = await scoresRequest;
      if (version !== playerVersion.current) return;
      setSummary(result);
      setAccountError('');
    } catch (err) {
      if (version !== playerVersion.current) return;
      setAccountError(`${failureMessage} ${(err as Error).message}`);
    }
  };

  // Every player change starts a fresh game, so one player's game is never saved for another.
  const changePlayer = (nextPlayer: api.User | null | undefined) => {
    playerVersion.current += 1;
    setPlayer(nextPlayer);
    setSummary(null);
    setAccountError('');
    initializeGame();
    if (nextPlayer) {
      showScores(api.getScores(), 'Could not load your scores.');
    }
  };

  const handleSignOut = async () => {
    try {
      await api.signOut();
      changePlayer(undefined);
    } catch (err) {
      setAccountError(`Could not sign out. ${(err as Error).message}`);
    }
  };

  // Initialize game automatically when component mounts, and restore any session
  useEffect(() => {
    initializeGame();
    api.getCurrentUser()
      .then(({ user }) => {
        if (user) changePlayer(user);
      })
      // Without a server the auth screen still offers guest mode.
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  const openBox = (boxId: number) => {
    if (gameEnded) return;

    const targetBox = boxes.find(box => box.id === boxId && !box.isOpen);
    if (targetBox) {
      new Audio(targetBox.hasTreasure ? chestOpenSound : evilLaughSound).play();

      const endsGame = targetBox.hasTreasure || boxes.every(box => box.isOpen || box.id === boxId);
      if (endsGame && player) {
        const finalScore = score + (targetBox.hasTreasure ? 200 : -50);
        showScores(api.saveScore(player.username, finalScore), 'Your score was not saved.');
      }
    }

    setBoxes(prevBoxes => {
      const updatedBoxes = prevBoxes.map(box => {
        if (box.id === boxId && !box.isOpen) {
          const newScore = box.hasTreasure ? score + 200 : score - 50;
          setScore(newScore);
          return { ...box, isOpen: true };
        }
        return box;
      });
      
      // Check if treasure is found or all boxes are opened
      const treasureFound = updatedBoxes.some(box => box.isOpen && box.hasTreasure);
      const allOpened = updatedBoxes.every(box => box.isOpen);
      if (treasureFound || allOpened) {
        setGameEnded(true);
      }
      
      return updatedBoxes;
    });
  };

  const resetGame = () => {
    initializeGame();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-amber-100 flex flex-col items-center justify-center p-8">
      <div className="text-center mb-8">
        <h1 className="text-4xl mb-4 text-amber-900">🏴‍☠️ Treasure Hunt Game 🏴‍☠️</h1>
        <p className="text-amber-800 mb-4">
          Click on the treasure chests to discover what's inside!
        </p>
        <p className="text-amber-700 text-sm">
          💰 Treasure: +$200 | 💀 Skeleton: -$50
        </p>
      </div>

      {player === undefined ? (
        !checkingSession && (
          <AuthScreen onSignedIn={changePlayer} onPlayAsGuest={() => changePlayer(null)} />
        )
      ) : (
        <>
      <PlayerBar
        user={player}
        summary={summary}
        error={accountError}
        onSignOut={handleSignOut}
        onSignIn={() => changePlayer(undefined)}
      />

      <div className="mb-8">
        <div className="text-2xl text-center p-4 bg-amber-200/80 backdrop-blur-sm rounded-lg shadow-lg border-2 border-amber-400">
          <span className="text-amber-900">Current Score: </span>
          <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            ${score}
          </span>
          {gameEnded && (
            <div className="mt-2">
              <span className="text-amber-900">Game Result: </span>
              <span
                className={score > 0 ? 'text-green-600' : score < 0 ? 'text-red-600' : 'text-amber-600'}
                style={{ fontWeight: 700 }}
              >
                {score > 0 ? 'WIN' : score < 0 ? 'LOSE' : 'TIE'}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
            {boxes.map((box) => (
              <motion.div
                key={box.id}
                className="flex flex-col items-center cursor-pointer"
                style={box.isOpen || gameEnded ? undefined : { cursor: `url("${keyCursor}") 38 6, pointer` }}
                whileHover={{ scale: box.isOpen ? 1 : 1.05 }}
                whileTap={{ scale: box.isOpen ? 1 : 0.95 }}
                onClick={() => openBox(box.id)}
              >
                <motion.div
                  initial={{ rotateY: 0 }}
                  animate={{ 
                    rotateY: box.isOpen ? 180 : 0,
                    scale: box.isOpen ? 1.1 : 1
                  }}
                  transition={{ 
                    duration: 0.6,
                    ease: "easeInOut"
                  }}
                  className="relative"
                >
                  <img
                    src={box.isOpen 
                      ? (box.hasTreasure ? treasureChest : skeletonChest)
                      : closedChest
                    }
                    alt={box.isOpen 
                      ? (box.hasTreasure ? "Treasure!" : "Skeleton!")
                      : "Treasure Chest"
                    }
                    className="w-48 h-48 object-contain drop-shadow-lg"
                  />
                  
                  {box.isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3, duration: 0.5 }}
                      className="absolute -top-8 left-1/2 transform -translate-x-1/2"
                    >
                      {box.hasTreasure ? (
                        <div className="text-2xl animate-bounce">✨💰✨</div>
                      ) : (
                        <div className="text-2xl animate-pulse">💀👻💀</div>
                      )}
                    </motion.div>
                  )}
                </motion.div>
                
                <div className="mt-4 text-center">
                  {box.isOpen ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.4, duration: 0.3 }}
                      className={`text-lg p-2 rounded-lg ${
                        box.hasTreasure 
                          ? 'bg-green-100 text-green-800 border border-green-300' 
                          : 'bg-red-100 text-red-800 border border-red-300'
                      }`}
                    >
                      {box.hasTreasure ? '+$200' : '-$50'}
                    </motion.div>
                  ) : (
                    <div className="text-amber-700 p-2">
                      Click to open!
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
      </div>

      {gameEnded && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center"
            >
              <div className="mb-4 p-6 bg-amber-200/80 backdrop-blur-sm rounded-xl shadow-lg border-2 border-amber-400">
                <h2 className="text-2xl mb-2 text-amber-900">Game Over!</h2>
                <p className="text-lg text-amber-800">
                  Final Score: <span className={`${score >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    ${score}
                  </span>
                </p>
                <p className="text-sm text-amber-600 mt-2">
                  {boxes.some(box => box.isOpen && box.hasTreasure) 
                    ? 'Treasure found! Well done, treasure hunter! 🎉' 
                    : 'No treasure found this time! Better luck next time! 💀'}
                </p>
              </div>
              
              <Button 
                onClick={resetGame}
                className="text-lg px-8 py-4 bg-amber-600 hover:bg-amber-700 text-white"
              >
                Play Again
              </Button>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}
