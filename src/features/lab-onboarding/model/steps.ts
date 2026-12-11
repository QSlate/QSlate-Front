import type { LabTourSection } from '@/entities/user';

export interface TourStep {
  readonly title: string;
  readonly instruction: string;
  readonly targets: readonly string[];
  readonly instructionsByTarget?: Readonly<Partial<Record<string, string>>>;
}

interface Tour {
  readonly replayLabel: string;
  readonly steps: readonly TourStep[];
}

export const LAB_TOURS: Readonly<Record<LabTourSection, Tour>> = {
  lab: {
    replayLabel: 'Revoir le tutoriel du Lab',
    steps: [
      {
        title: 'Bienvenue dans le Lab',
        instruction:
          'Teste tes stratégies sur des données de marché et lis les résultats dans ton dashboard.',
        targets: ['workspace'],
      },
      {
        title: 'Organise ton dashboard',
        instruction:
          'Clique sur « Personnaliser », puis saisis la poignée d’un widget pour le déplacer.',
        targets: [
          'widget-grip',
          'add-widget',
          'customize-editing',
          'customize',
        ],
        instructionsByTarget: {
          'add-widget':
            'Clique sur « Ajouter un widget » pour faire apparaître sa poignée de déplacement.',
          'widget-grip':
            'Saisis la poignée d’un widget pour le déplacer. Au clavier, utilise les flèches.',
          'customize-editing':
            'Fais défiler le dashboard jusqu’à une poignée. Au clavier, utilise les flèches pour déplacer le widget.',
        },
      },
      {
        title: 'Écris ta stratégie',
        instruction:
          'Ouvre « Stratégies » dans le rail pour créer ou importer une stratégie Python.',
        targets: ['strategies'],
      },
      {
        title: 'Lance un backtest',
        instruction:
          'Choisis ta stratégie, tes données, la période et le capital, puis clique sur « Lancer ».',
        targets: ['composer'],
      },
    ],
  },
  strategies: {
    replayLabel: 'Revoir le tutoriel des stratégies',
    steps: [
      {
        title: 'Créer ou importer',
        instruction:
          'Clique sur « Nouvelle » pour partir d’un modèle ou sur « Importer » si tu as déjà un fichier Python.',
        targets: ['strategy-create'],
      },
      {
        title: 'Enregistrer une stratégie',
        instruction:
          'Modifie le code Python, puis clique sur « Enregistrer ». Le bouton « Historique » ouvre les versions enregistrées.',
        targets: ['strategy-save', 'strategy-readonly', 'strategy-empty'],
        instructionsByTarget: {
          'strategy-readonly':
            'Une stratégie installée depuis le Market est en lecture seule. Clique sur « Nouvelle » pour écrire la tienne.',
          'strategy-empty':
            'Crée ou importe une stratégie pour ouvrir l’éditeur Python et accéder au bouton « Enregistrer ».',
        },
      },
    ],
  },
  data: {
    replayLabel: 'Revoir le tutoriel des données',
    steps: [
      {
        title: 'Repérer les données publiques',
        instruction:
          'Repère le marché et la fréquence des bougies. Les jeux publics sont disponibles dans le sélecteur « Données » du Lab.',
        targets: ['public-datasets', 'public-datasets-empty'],
        instructionsByTarget: {
          'public-datasets-empty':
            'Aucun jeu public ne s’affiche pour le moment. Tu peux importer tes propres bougies à l’étape suivante.',
        },
      },
      {
        title: 'Importer tes bougies',
        instruction:
          'Clique sur « Importer un fichier » et choisis un CSV ou un Parquet. Retrouve ensuite son statut dans « Mes données ».',
        targets: ['dataset-import'],
      },
    ],
  },
  history: {
    replayLabel: 'Revoir le tutoriel de l’historique',
    steps: [
      {
        title: 'Rouvrir un backtest',
        instruction:
          'Clique sur « Ouvrir » sur la ligne d’un backtest terminé pour retrouver ses résultats dans le Lab.',
        targets: ['history-open', 'history-list', 'history-empty'],
        instructionsByTarget: {
          'history-list':
            'Fais défiler le tableau au besoin. Le bouton « Ouvrir » figure à droite des backtests terminés.',
          'history-empty':
            'Lance un premier backtest dans le Lab. Une fois terminé, ses résultats seront accessibles ici avec « Ouvrir ».',
        },
      },
      {
        title: 'Comparer des backtests',
        instruction:
          'Coche entre deux et quatre backtests terminés, puis clique sur « Comparer ».',
        targets: ['history-compare-ready', 'history-compare'],
        instructionsByTarget: {
          'history-compare':
            'Le bouton « Comparer » s’active quand tu coches au moins deux backtests terminés.',
        },
      },
    ],
  },
  market: {
    replayLabel: 'Revoir le tutoriel du Market',
    steps: [
      {
        title: 'Chercher dans le Market',
        instruction:
          'Saisis un nom ou un mot-clé pour chercher une stratégie ou un widget de la communauté.',
        targets: ['market-search'],
      },
      {
        title: 'Ouvrir une fiche',
        instruction:
          'Clique sur le titre pour lire la fiche. « Installer » ajoute une stratégie à ta liste ou un widget à ton catalogue.',
        targets: ['market-item', 'market-empty'],
        instructionsByTarget: {
          'market-empty':
            'Quand un résultat apparaît, clique sur son titre pour ouvrir sa fiche et retrouver « Installer ».',
        },
      },
    ],
  },
  settings: {
    replayLabel: 'Revoir le tutoriel des réglages',
    steps: [
      {
        title: 'Ajuster l’apparence',
        instruction:
          'Choisis le thème du Lab et les couleurs des gains et des pertes dans « Apparence ».',
        targets: ['settings-appearance'],
      },
      {
        title: 'Connecter un runner',
        instruction:
          'Dans « Clés API du runner », utilise « Nouvelle clé » pour choisir les permissions de ton runner local ou de ton script.',
        targets: ['settings-keys'],
      },
    ],
  },
};
