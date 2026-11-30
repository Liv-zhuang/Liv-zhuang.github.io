import { Container } from '@chakra-ui/react'
import Hero from '../components/Hero'
import Skills from '../components/Skills'
import Track from '../components/Track'
import Contact from '../components/Contact'
import NetworkChips from '../components/NetworkChips'
import Comments from '../components/Comments'
import Footer from '../components/Footer'

// 原首页内容整体保留为「关于我」页；新增「我的人脉」与公开留言板。
export default function AboutPage() {
  return (
    <>
      <Hero />
      <Skills />
      <Track />
      <Contact />
      <Container maxW={['full', 'full', '7xl']} px={[2, 4, 8]}>
        <NetworkChips />
        <Comments id="comment-about" page="about" titleKey="comments.titleAbout" />
      </Container>
      <Footer />
    </>
  )
}
