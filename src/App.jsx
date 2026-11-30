import { Box } from '@chakra-ui/react'
import Navbar from './components/Navbar'
import ParticleLanding from './pages/ParticleLanding'
import AboutPage from './pages/AboutPage'
import JobsPage from './pages/JobsPage'
import Play2048 from './pages/Play2048'
import { useRoute } from './lib/route'

export default function App() {
  const route = useRoute()

  return (
    <Box id="top" minH="100vh">
      <Navbar route={route} />
      {route === 'home' && <ParticleLanding />}
      {route === 'about' && <AboutPage />}
      {route === 'jobs' && <JobsPage />}
      {route === 'play' && <Play2048 />}
    </Box>
  )
}
