import { Suspense, lazy } from 'react'
import { Box } from '@chakra-ui/react'
import Navbar from './components/Navbar'
import ParticleLanding from './pages/ParticleLanding'
import AboutPage from './pages/AboutPage'
import JobsPage from './pages/JobsPage'
import GamesPage from './pages/GamesPage'
import Minesweeper from './pages/Minesweeper'
import Sudoku from './pages/Sudoku'
import Play2048 from './pages/Play2048'
import { useRoute } from './lib/route'
import { GameViewportProvider } from './lib/gameViewport'

// 跑酷页依赖 three.js（约 600KB），改成按需加载：不进去就不下载
const Runner = lazy(() => import('./pages/Runner'))

export default function App() {
  const route = useRoute()

  return (
    <GameViewportProvider>
      <Box id="top" minH="100vh">
        <Navbar route={route} />
        {route === 'home' && <ParticleLanding />}
        {route === 'about' && <AboutPage />}
        {route === 'jobs' && <JobsPage />}
        {route === 'games' && <GamesPage />}
        {route === 'mines' && <Minesweeper />}
        {route === 'sudoku' && <Sudoku />}
        {route === 'play' && <Play2048 />}
        {route === 'runner' && (
          <Suspense fallback={<Box minH="60vh" />}>
            <Runner />
          </Suspense>
        )}
      </Box>
    </GameViewportProvider>
  )
}
