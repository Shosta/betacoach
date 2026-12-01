import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/betacoach/', // pour GitHub Pages
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'BetaCoach',
        short_name: 'BetaCoach',
        description: "Analyse tes voies d'escalade",
        theme_color: '#121212',
        background_color: '#121212',
        display: 'standalone',
        orientation: 'portrait',
        icons: []
      }
    })
  ]
});
