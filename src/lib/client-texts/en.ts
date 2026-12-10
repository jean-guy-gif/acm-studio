import { ENGLISH_STUDY } from '@/lib/client-texts/study-en';
import type {
  NeighbourhoodBlockKey,
  PlanningCategory,
} from '@/features/neighbourhood-link/services/neighbourhood-blocks';
import type { ClientTexts } from '@/lib/client-texts/types';
import { formatNumber } from '@/lib/format';

// Mission 140 — l'anglais (britannique : « 6 November », « €1,639,500 »). À FAIRE RELIRE par un
// locuteur natif (`docs/MODELES_A_RELIRE.md`) ; écrit, jamais généré par une IA (23/10).
// « €700k », « €1.2m » : un budget arrondi, en anglais.
function englishBudget(value: number): string {
  return value >= 1_000_000
    ? `€${formatNumber(value / 1_000_000, { language: 'en' })}m`
    : `€${formatNumber(value / 1_000, { language: 'en' })}k`;
}

// 1st, 2nd, 3rd, 4th… 11th, 12th, 13th, 21st.
function englishOrdinal(rank: number): string {
  const lastTwo = rank % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${rank}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[rank % 10] ?? 'th';
  return `${rank}${suffix}`;
}

// Mission 148 B — « dont N vus ensemble » (M112), quand des concurrents hors Live entrent au calcul.
function seenTogetherEn(count: number, seen: number | null): string {
  return seen != null && seen < count ? `, ${seen} of which we viewed together` : '';
}

export const ENGLISH_TEXTS: ClientTexts = {
  labels: {
    propertyType: {
      apartment: 'Flat',
      house: 'House',
      land: 'Land',
      building: 'Building',
      commercial: 'Commercial premises',
      parking: 'Parking space',
    },
    exposure: {
      north: 'North',
      north_east: 'North-east',
      east: 'East',
      south_east: 'South-east',
      south: 'South',
      south_west: 'South-west',
      west: 'West',
      north_west: 'North-west',
      dual_aspect: 'Dual aspect',
      multiple: 'Multiple',
      unknown: 'Not given',
    },
    condition: {
      new: 'New',
      excellent: 'Excellent',
      good: 'Good',
      to_refresh: 'Needs refreshing',
      to_renovate: 'Needs renovation',
      major_renovation: 'Major works needed',
    },
    heating: {
      individual_electric: 'Individual electric',
      individual_gas: 'Individual gas',
      individual_heat_pump: 'Individual heat pump',
      individual_fuel: 'Individual oil',
      individual_wood: 'Individual wood',
      collective_gas: 'Shared gas',
      collective_fuel: 'Shared oil',
      collective_heat_network: 'District heating',
      mixed: 'Mixed',
      none: 'None',
      unknown: 'Not given',
    },
    outdoor: {
      balcony: 'Balcony',
      terrace: 'Terrace',
      garden: 'Garden',
      loggia: 'Loggia',
      veranda: 'Veranda',
      roof_terrace: 'Roof terrace',
      none: 'None',
    },
    parking: {
      garage: 'Garage',
      closed_box: 'Lock-up garage',
      indoor_parking: 'Covered parking',
      outdoor_parking: 'Outdoor parking',
      carport: 'Carport',
      none: 'None',
    },
  },
  common: {
    rooms: (count) => `${count} room${count > 1 ? 's' : ''}`,
    competitorFallback: 'Competing property',
    yourAnswer: 'Your answer',
    commentOptional: 'Comment (optional)',
    addComment: '+ Add a comment',
    unknownLocation: 'Location unknown',
    linkGone: {
      title: 'This link is no longer valid',
      body: (what) =>
        `${what} has been withdrawn, or its link has expired: it is valid for 30 days. To receive it again, ask your adviser.`,
      what: {
        synthesis: 'The meeting file',
        marketUpdate: 'The market update',
        marketStudy: 'The market study',
        dossier: 'Your selection',
        offer: 'The purchase offer',
        voucher: 'The viewing form',
      },
    },
    photos: {
      noneForListing: 'No photos available for this listing',
      unavailable: 'Photo not available for this listing',
      short: 'N/A',
      enlarge: (count) => `Enlarge the photos (${count})`,
      photoOf: (index, count) => `Photo ${index} of ${count}`,
      viewer: 'Photo viewer',
      close: 'Close',
      previous: 'Previous photo',
      next: 'Next photo',
    },
    priceBasis: {
      advisorOnly: 'Price set by your adviser',
      advisorFrom: (competitors) => `Price set by your adviser based on ${competitors}`,
      calculatedOn: (competitors) => `Calculated on ${competitors}`,
      competitors: (count, seen) =>
        `${count} competing propert${count > 1 ? 'ies' : 'y'}${
          seen != null && seen < count ? `, ${seen} of which we viewed together` : ''
        }`,
    },
    grid: {
      title: 'Against your property, criterion by criterion',
      empty: 'No comparable criteria are available for this competing property.',
      criteria: {
        surface: 'Floor area',
        rooms: 'Rooms',
        bedrooms: 'Bedrooms',
        condition: 'Condition',
        energy_rating: 'EPC',
        ges_rating: 'GHG',
        outdoor: 'Outdoor space',
        parking: 'Parking',
        exposure: 'Aspect',
      },
      status: {
        same: 'Equivalent',
        competitor_advantage: 'Advantage to them',
        competitor_weakness: 'Advantage to you',
        unknown: 'Not given',
      },
      none: 'None',
      legend: {
        green: 'green',
        grey: 'grey',
        orange: 'orange',
        forYou: 'advantage to you',
        equivalent: 'equivalent',
        forThem: 'advantage to them',
      },
      chipStatus: { competitor_weakness: 'to you', competitor_advantage: 'to them' },
    },
    guessGap: {
      below: (percent) => `${percent} below the asking price`,
      above: (percent) => `${percent} above the asking price`,
      equal: 'the asking price',
      answer: (amount) => `Your answer: ${amount}`,
    },
    alignment: {
      green: 'Price in line with the market',
      orange: 'Close to the market',
      red: 'Far from the market',
    },
    pricePosition: {
      sentence: (price, where) => `At ${price}, your property would be ${where}.`,
      mostExpensive: (total) => `the most expensive of the ${total} properties compared`,
      cheapest: (total) => `the least expensive of the ${total} properties compared`,
      amongMostExpensive: (total) => `among the most expensive of the ${total} properties compared`,
      amongCheapest: (total) => `among the least expensive of the ${total} properties compared`,
      middle: (total) => `in the middle of the ${total} properties compared`,
      rank: (rank, total) => `the ${englishOrdinal(rank)} least expensive out of ${total}`,
    },
    questionMark: '?',
  },
  neighbourhood: {
    title: 'Living here',
    subtitle: 'The neighbourhood, schools and shops',
    heading: 'Living here — the neighbourhood, schools and shops',
    open: 'Open the neighbourhood page',
    scan: (address) => `Scan to discover the neighbourhood, or type ${address}`,
    scanOnly: 'Scan to discover the neighbourhood.',
    validUntil: (day) => `Link valid until ${day}.`,
  },
  quartier: {
    kicker: 'Your neighbourhood',
    salesKicker: 'What your neighbours sold',
    home: 'Your property',
    source: (name, day) => `Source: ${name}${day ? `, data as of ${day}` : ''}`,
    frozen: (day) => `Public information as of ${day}.`,
    sources: {
      urbanisme: 'Géoportail de l’urbanisme (IGN, French planning portal)',
      risques: 'Géorisques (French Ministry for the Ecological Transition)',
      population: 'Insee (French statistics office), local tax income data, 200 m grid squares',
      copropriete: 'National register of co-ownerships (Anah)',
      permis: 'Sitadel (SDES), building permits',
      ventes: 'DVF (DGFiP), sales of existing homes',
    } satisfies Record<NeighbourhoodBlockKey, string>,
    within: (meters) => `Around the property, within ${meters}`,
    range: (from, to) => `${from} to ${to}`,
    nothing: 'nothing recorded',
    diagram: 'A diagram of distances, not a map: directions are not known.',
    scale: { commune: 'the municipality', address: 'the property’s address' },
    planning: {
      title: 'Planning',
      parcel: 'Your plot',
      headline: (parcel, within40, meters40) =>
        parcel > 0
          ? `${parcel} planning ${parcel > 1 ? 'items' : 'item'} recorded on your plot.`
          : within40 > 0
            ? `Nothing recorded on your plot; ${within40} ${within40 > 1 ? 'items' : 'item'} within ${meters40}.`
            : `Nothing recorded on your plot, nor within ${meters40}.`,
      item: (category, count) => {
        const many = count > 1;
        const words: Record<PlanningCategory, [string, string]> = {
          voirie: ['site reserved for a road', 'sites reserved for a road'],
          alignement: ['road alignment line', 'road alignment lines'],
          equipement: [
            'site reserved for a public facility',
            'sites reserved for public facilities',
          ],
          logements: ['site reserved for housing', 'sites reserved for housing'],
          attente: ['area awaiting a project', 'areas awaiting a project'],
          oap: ['development guideline', 'development guidelines'],
          perimetre: ['special local planning area', 'special local planning areas'],
        };
        return `${count} ${words[category][many ? 1 : 0]}`;
      },
      count: (count) => (count > 1 ? 'items recorded' : 'item recorded'),
      nearest: (meters) => `the nearest at ${meters}`,
    },
    permits: {
      title: 'Building permits',
      headline: (count, meters, since) =>
        count > 0
          ? `${count} building ${count > 1 ? 'permits' : 'permit'} within ${meters}${since ? `, since ${since}` : ''}.`
          : `No building permit recorded within ${meters}${since ? ` since ${since}` : ''}.`,
      count: (count) => (count > 1 ? 'permits' : 'permit'),
      none: 'none',
      more: (count, meters) =>
        `and ${count} other ${count > 1 ? 'permits' : 'permit'} within ${meters}`,
      at: (meters) =>
        `at ${meters.length > 1 ? `${meters.slice(0, -1).join(', ')} and ${meters[meters.length - 1]}` : meters[0]}`,
      line: ({ dwellings, surface, state, month, distance }) => {
        const parts = [
          dwellings != null ? `${dwellings} ${dwellings > 1 ? 'homes' : 'home'}` : null,
          surface,
          state === 'autorise'
            ? month
              ? `approved in ${month}`
              : 'approved'
            : state === 'commence'
              ? 'works started'
              : state === 'termine'
                ? 'completed'
                : null,
        ].filter(Boolean);
        return `${parts.join(', ')}${distance ? `${parts.length ? ' · ' : ''}at ${distance}` : ''}`;
      },
    },
    risks: {
      title: 'Risks',
      headline: (earthquake, clay) => {
        const same =
          (earthquake === 2 && clay === 1) ||
          (earthquake === 4 && clay === 2) ||
          (earthquake === 5 && clay === 3);
        if (same && clay != null)
          return `Earthquake and clay: a ${['low', 'medium', 'high'][clay - 1]} level.`;
        const parts = [
          earthquake != null
            ? `Earthquake: zone ${earthquake} of 5, “${['very low', 'low', 'moderate', 'medium', 'high'][earthquake - 1]}”`
            : null,
          clay != null ? `clay: ${['low', 'medium', 'high'][clay - 1]} exposure` : null,
        ].filter(Boolean);
        return parts.length
          ? `${parts.join('; ')}.`
          : 'The risks of the municipality and of your address.';
      },
      earthquake: 'Earthquake',
      clay: 'Clay',
      radon: 'Radon',
      earthquakeLevels: ['very low', 'low', 'moderate', 'medium', 'high'],
      clayLevels: ['low', 'medium', 'high'],
      radonLevels: ['low', 'low, easier transfer', 'significant'],
      earthquakeCaption: (level) =>
        `zone ${level} of 5: “${['very low', 'low', 'moderate', 'medium', 'high'][level - 1]}”`,
      clayCaption: (level) => `${['low', 'medium', 'high'][level - 1]} exposure, on 3 levels`,
      radonCaption: (level) =>
        `category ${level} of 3: “${['low', 'low, easier transfer', 'significant'][level - 1]}” potential`,
      disasters: 'Natural disasters',
      disastersCaption: (count, latest) =>
        count === 0
          ? 'none recognised'
          : `recognised${latest ? `, ${count > 1 ? 'the latest ' : ''}on ${latest}` : ''}`,
      flood: 'Listed municipality',
      floodCaption: (name) => `area at significant flood risk: ${name}`,
    },
    population: {
      title: 'Population',
      headline: (inhabitants) => `${inhabitants} residents around your property.`,
      within: (meters) => `Within ${meters}, rounded figures`,
      inhabitants: 'residents',
      households: 'households',
      perHousehold: 'people per household',
      pictogram: (count, what) => `(one pictogram: ${count} ${what})`,
    },
    condominium: {
      title: 'The co-ownership',
      headline: (lots, from, to) =>
        `A co-ownership${lots != null ? ` of ${lots} residential ${lots > 1 ? 'units' : 'unit'}` : ''}${
          from != null && to != null
            ? `, built between ${from} and ${to}`
            : to != null
              ? `, built before ${to}`
              : from != null
                ? `, built after ${from}`
                : ''
        }.`,
      atAddress: 'At the property’s address',
      near: (meters) => `About ${meters} from the property`,
      built: 'built',
      today: 'today',
      lots: 'residential units',
      syndic: 'Managing agent’s mandate',
      syndicEnded: (day) => `ended on ${day}`,
      syndicActive: 'ongoing',
    },
    sales: {
      title: 'Actual sales',
      headline: (count, type, surface, since) => {
        const many = count > 1;
        const noun =
          type === 'maison'
            ? many
              ? 'houses'
              : 'house'
            : type === 'appartement'
              ? many
                ? 'flats'
                : 'flat'
              : many
                ? 'homes'
                : 'home';
        const size = surface ? ` from ${surface.from} to ${surface.to}` : '';
        return `${count} ${noun}${size} sold around you${since ? ` since ${since}` : ''}`;
      },
      within: (meters) => `Within ${meters} of your property`,
      about: (meters) => `about ${meters} away`,
      legend: 'Each dot: a sale, at its date, higher when the price is higher. Actual sale prices.',
      legendMany:
        'Each dot: a sale, at its date, higher when the price is higher. Prices shown where there is room: the lowest, the highest and the most recent. Actual sale prices.',
      columns: {
        month: 'Sold in',
        street: 'Street',
        rooms: 'Rooms',
        surface: 'Area',
        distance: 'About',
        price: 'Price',
      },
      none: 'No sale recorded around you.',
      shortPrice: (thousands) => `€${thousands}k`,
      kept: (count) =>
        count === 1 ? 'the sale selected for you' : `the ${count} sales selected for you`,
    },
  },
  live: {
    perceived: {
      question: 'At what price would you position your property today?',
      savedHint: 'Your starting price is noted: it can no longer be changed.',
      hint: 'Your instinct first, before looking at the market: that is what we note here.',
      label: 'Your sense of value',
      confirmHint: 'Is this your price? Once confirmed, it can no longer be changed.',
      seePrices: 'See the competing properties and their asking prices',
      seePricesAsk: 'Shall we look at the competing properties and their asking prices now?',
      seePricesYes: 'Yes, see the prices',
      seePricesBack: 'Back to the question',
    },
    competition: {
      question: 'Is this a serious competing property for yours?',
      hint: 'Look at the property as a buyer would — its price comes next.',
      serious: { yes: 'Yes, a serious competing property', no: 'No', unsure: 'Not sure' },
      seriousShort: { yes: 'Yes, serious', no: 'No', unsure: 'Not sure' },
    },
    priceReveal: {
      question: 'Does this price seem right to you?',
      guessFirst:
        'First give the price you imagine, on the previous screen: the real price appears next.',
      hint: 'Here is the price actually listed. What do you think, compared with the price you imagined?',
      listed: 'Price listed on the market',
      perSqm: 'Price per m²',
      position: 'Position (price/m²)',
      legend: 'In your view, this price is…',
    },
    duration: {
      question: 'Why is it still on the market?',
      revealedHint:
        'The time on the market is revealed — what is keeping this property on the market?',
      hint: 'Your instinct first: how long has this property been for sale?',
      listed: 'Listed price',
      perSqm: 'Price per m²',
      serious: 'Serious competing property?',
      notGiven: 'Not given',
      days: (count) => `${formatNumber(count, { language: 'en' })}\u00a0day${count > 1 ? 's' : ''}`,
      observedDays: (count) =>
        `${formatNumber(count, { language: 'en' })} day${count > 1 ? 's' : ''}`,
      label: 'The time you imagine',
      unit: 'days',
      why: 'Why, in your view?',
      answerFirst: 'Give your answer first: the actual time on the market appears next.',
      observed: 'Time on the market',
      unavailable: 'Not available',
      observedSince: (days) => `On the market for ${days} days`,
      more: (gap, guess) => `That is ${gap} days more than your answer (${guess} days).`,
      less: (gap, guess) => `That is ${gap} days less than your answer (${guess} days).`,
      initialPrice: 'Initial price',
      drop: 'Price reduction',
      noHistory: 'No price history available.',
    },
    quick: {
      guessQuestion: 'A serious competing property? And at what price, in your view?',
      guessHint: 'Look at this property as a buyer would, then give the price you imagine.',
      seriousLegend: 'Is this a serious competing property for yours?',
      nextScreen: 'The real price appears on the next screen.',
      revealQuestion: 'Here is its price.',
      priceOnly: 'The price actually listed, compared with the price you imagined.',
      durationShown: 'And here is how long it has been for sale.',
      durationAsk: 'And how long do you think it has been for sale?',
      durationNote: 'The actual time on the market will appear in place of this field.',
    },
    direct: {
      question: 'A property for sale near yours',
      hint: 'What it shares with yours, what sets it apart, and its price.',
    },
    price: {
      question: 'At what price do you think this property is listed?',
      savedHint: 'Your answer is noted: it can no longer be changed.',
      hint: 'Give the price you imagine: the real price appears on the next screen.',
      label: 'The price you imagine',
      note: 'The real price is not shown here. Go to the next screen to find out.',
    },
    titles: {
      intro: 'Introduction',
      subject_property: 'Your property',
      seller_perceived_price: 'Your sense of value',
      comparable_competition: 'A serious competing property?',
      comparable_price: 'At what price?',
      comparable_price_reveal: 'Does this price seem right to you?',
      comparable_duration: 'Why is it still for sale?',
      comparable_quick_guess: 'A serious competing property, and at what price?',
      comparable_quick_reveal: 'Its price, and since when?',
      comparable_direct: 'Its price and time on the market',
      dpe_market: 'The EPC against the market',
      advisor_closest: 'The competing property closest to yours',
      dangerous_competitor: 'The most dangerous competing property',
      seller_revised_price: 'Your price after seeing the market',
      price_analysis: 'Price analysis',
      conclusion: 'Conclusion',
      closing_question: 'Ready to launch?',
      neighbourhood_block: 'Your neighbourhood',
      neighbourhood_sales: 'What your neighbours sold',
    },
    shell: {
      kicker: 'Your property meeting',
      competitorOf: (index, total) => `Competing property ${index} of ${total}`,
      stepOf: (step, total) => `Step ${step} of ${total}`,
      previous: '← Previous',
      skip: 'Skip',
      validate: 'Confirm and continue →',
      confirm: 'Confirm and continue →',
      revealDuration: 'Reveal the time on the market →',
      finish: 'End the meeting →',
      retry: 'Try again',
      saving: 'Saving…',
      savingPrice: 'Saving the price…',
      answerSaved: 'Answer saved',
      noteSaved: 'Score saved',
      failedSave: 'An answer could not be saved — tap Try again',
      connectionLost: 'Connection lost — tap Confirm to try again',
      // Mission 144 — même clé que le français ; le Live en anglais garde ses messages (M144).
      // Mission 144 — le message nomme le bouton présent à l'écran.
      connectionLostTouch: (button, isRetry) =>
        `Connection lost — tap ${button}${isRetry ? '' : ' to try again'}`,
      saveFailedTouch: (button, isRetry) =>
        `Could not save — tap ${button}${isRetry ? '' : ' to try again'}`,
      sessionExpired: 'Session expired — sign in again to resume the Live',
      saveFailed: 'Could not save. Please try again.',
      analysisFailed: 'Analysis unavailable. Please try again.',
      noteFailed: 'The score could not be saved. Please try again.',
      durationMissing: 'Enter the time you imagine.',
      priceGuessMissing: 'Enter the price you imagine.',
      perceivedMissing: 'Enter the price you have in mind.',
      revisedMissing: 'Enter your price, or tap “Skip”.',
      unavailable: 'This screen is not available at the moment.',
      quitTitle: 'Leave the meeting?',
      quitUnsaved:
        'Some answers have not been saved yet. Stay a moment, or retry saving before leaving.',
      quitSaved: 'Your answers are saved.',
      stay: 'Stay',
      quit: 'Leave',
      quitAnyway: 'Leave anyway',
      light: 'Light',
      dark: 'Dark',
      toLight: 'Switch to light theme',
      toDark: 'Switch to dark theme',
      fullscreen: 'Full screen',
      exitFullscreen: 'Exit full screen',
    },
    intro: {
      title: 'Let’s look together at the properties competing with yours.',
      start: 'Start the presentation',
      count: (count) => `${count} competing propert${count > 1 ? 'ies' : 'y'} to review`,
    },
    property: {
      title: 'Your property',
      askHint: 'Do you recognise your property in this presentation?',
      showHint: 'Your property, as we are about to compare it with the properties for sale.',
      fallbackAlt: 'Your property',
      stats: {
        type: 'Type',
        surface: 'Size',
        rooms: 'Rooms',
        bedrooms: 'Bedrooms',
        floor: 'Floor',
        exposure: 'Aspect',
        condition: 'Condition',
        construction: 'Built',
        heating: 'Heating',
        energy: 'EPC',
        ges: 'GHG',
        outdoor: 'Outdoor space',
        parking: 'Parking',
        district: 'Neighbourhood',
        city: 'Town',
        address: 'Address',
      },
      highlights: 'Highlights',
      question: 'Does this presentation match your property?',
      confirmed: {
        yes: 'Yes, that’s my property',
        no: 'No, some things need correcting',
      },
    },
    dpe: {
      title: 'Your EPC against the market',
      hint: 'Buyers compare the energy rating of each property before viewing.',
      yours: 'Your property',
      noDpe: 'No EPC yet: the energy assessor will carry it out.',
      competitors: 'Competing properties',
      competitorCount: (count) => `${count} competing propert${count > 1 ? 'ies' : 'y'}`,
      unknown: (reference) =>
        `The competing properties are mostly rated ${reference}. Once the energy assessor has been, your property will need to be rated ${reference === 'A' ? 'A' : `${reference} or better`} to stay in the running; below that, the pricing strategy may need adjusting.`,
      better: 'Your EPC is an advantage over the competing properties.',
      equal: 'Your EPC is in line with the competing properties.',
      worse:
        'Your EPC is weaker than that of most competing properties: buyers will compare. Something to factor into the pricing strategy.',
    },
    revised: {
      question:
        'Now that you have seen these properties, what price would you put yours on the market at?',
      savedHint: 'Your price has been noted: it can no longer be changed.',
      hint: 'Your price, now that you have seen the market. You can also skip this.',
      label: 'Your price after seeing the market',
      confirmHint: 'Is this your price? Once confirmed, it can no longer be changed.',
    },
    closest: {
      title: 'The competing property closest to yours',
      hint: 'The one buyers will most often weigh against your property.',
      badge: 'Closest to your property',
    },
    dangerous: {
      question: 'Which competing property seems the most dangerous to you?',
      hint: 'The properties you judged serious (or were unsure about), with their price revealed.',
      none: 'No property was judged a serious or possible competing property.',
      review: 'View again',
      others: 'The other properties we looked at',
      serious: (answer) => `Serious competing property: ${answer}`,
      notGiven: 'Not given',
      why: 'Why that one?',
    },
    analysis: {
      title: 'Price analysis',
      pendingHint: 'Still to go through:',
      readyHint: 'Everything has been covered: the analysis is ready.',
      goTo: 'Go there',
      showAnalysis: 'Show the analysis',
      pendingPerceived: 'Your perceived value',
      pendingCompetitor: (index, label) => `Competing property ${index} (${label})`,
      hintWithPrice: 'Here is the market, against the price you had in mind.',
      hintDirect: 'Here is the market for the properties we looked at together.',
      pathStart: (price) => `At the start: ${price}`,
      pathAfter: (price) => ` → After seeing the market: ${price}`,
      perceived: 'Your perceived value',
      competitorPrice: 'Competing properties’ price',
      advisor: 'Adviser’s analysis',
      listed: 'Asking prices',
      range: (low, high) => `${low} to ${high}`,
      median: 'Median price',
      dropped: 'Known price reductions',
      droppedValue: (count, total) => `${count} of ${total}`,
      medianDays: 'On the market for (median)',
      medianDaysValue: (days, count) => `${days} day${count > 1 ? 's' : ''}`,
      gaps: 'Differences',
      gapSellerMarket: 'Your perceived value vs competing properties’ price',
      gapSellerAdvisor: 'Your perceived value vs adviser’s analysis',
      gapMarketAdvisor: 'Competing properties’ price vs adviser’s analysis',
      band: {
        title: 'The asking prices of the properties you have seen',
        start: 'At the start',
        revised: 'After the market',
        dangerous: 'Most dangerous in your view',
        competitors: 'Competing properties’ price',
        dot: 'A competing property',
        marker: (label, price) => `${label}: ${price}`,
      },
    },
    conclusion: {
      title: 'Conclusion',
      hint: 'What this meeting has built, in black and white — the decision is yours.',
      perceived: 'Your perceived value',
      competitorPrice: 'Competing properties’ price',
      advisor: 'Adviser’s analysis',
      closestLine: 'Competing property closest to yours',
      dangerousLine: 'Most dangerous competing property',
      notSelected: 'Not chosen',
      justification: 'Adviser’s reasoning',
      closestCard: 'The competing property closest to yours',
      dangerousCard: 'The competing property that gives you most to think about',
      sentence:
        'The competing properties’ price shows which properties yours will be compared with. The adviser’s analysis sets the professional positioning we propose.',
      priceQuestion: 'What price shall we go with?',
      priceHint: 'The price we agree on together. Nothing is filled in in advance.',
      saving: 'Saving…',
      save: 'Save the price',
      saved: 'Your listing price is saved.',
    },
    closing: {
      question: (hasAgreedPrice) =>
        hasAgreedPrice
          ? 'On a scale of 1 to 10, how ready are you to put your property on the market at this price?'
          : 'On a scale of 1 to 10, how ready are you to put your property on the market?',
      scale: '1: not ready yet · 10: let’s go.',
      scoreGroup: 'Your score, from 1 to 10',
      launch: 'So, shall we put it on the market?',
      missing: 'What would you need to be at 10?',
      answerOptional: 'Your answer (optional)',
      agreedPrice: 'Your listing price',
    },
    competitorReview: {
      competitor: (position) => `Competing property ${position}`,
      close: 'Close',
      listed: 'Asking price',
      perSqm: 'Price per m²',
      since: 'On the market for',
      days: (days) => `${days} days`,
    },
    listing: {
      open: 'View the listing',
      opening: 'Opening…',
      failed: (button) => `The listing did not open — tap ${button} to try again`,
      title: 'The listing as it was recorded',
      close: 'Close',
      listed: 'Asking price',
      recorded: (portal, day, atImport, price) =>
        `Recorded${portal ? ` on ${portal}` : ''} on ${day}${atImport ? ' when imported' : ''}${price ? `: ${price}` : ''}`,
      recordedAsIs: 'As recorded',
      lastCheck: (day, price, unchanged) =>
        `Checked again on ${day}: ${price}${unchanged ? ', unchanged' : ''}`,
      drop: (from, to, day) => `A known price reduction: ${from} → ${to} on ${day}`,
      gone: (day) =>
        day
          ? `The listing has been offline since ${day}: the recorded copy above remains.`
          : 'The listing is no longer online: the recorded copy above remains.',
      bedrooms: (count) => `${count} bedroom${count > 1 ? 's' : ''}`,
      land: (area) => `Land ${area}`,
      dpe: (rating) => `EPC ${rating}`,
    },
    buyers: {
      phrase: 'families are looking for a property like yours and are ready to view',
      promise: 'With your agreement, I will contact them this week.',
      financing: 'Financing approved',
      back: 'Back to the meeting',
      since: (weeks) =>
        weeks < 1
          ? 'searching for less than a week'
          : `searching for ${weeks} week${weeks > 1 ? 's' : ''}`,
      budget: (low, high) => `${englishBudget(low)} – ${englishBudget(high)}`,
    },
    neutral: {
      pause: 'Meeting paused',
      thanks: 'Thank you for your time',
      thanksTab: 'Thank you',
      resume: 'Resume →',
    },
    answers: {
      coherence: {
        coherent: 'Yes, this price seems right',
        too_high: 'No, it’s too high',
        too_low: 'No, it’s too low',
        unsure: 'Hard to say',
      },
      coherenceShort: {
        coherent: 'Yes, consistent',
        too_high: 'Too high',
        too_low: 'Too low',
        unsure: 'Not sure',
      },
      dangerousReasonShort: {
        better_value: 'Value for money',
        better_condition: 'Better condition',
        better_location: 'Location',
        better_surface: 'Larger size',
        better_outdoor: 'Better outdoor space',
        better_features: 'Features',
        more_attractive_price: 'More attractive price',
        other: 'Other',
      },
      durationReason: {
        price_too_high: 'Price too high',
        condition: 'Condition of the property',
        location: 'Location',
        presentation: 'How the listing is presented',
        work_required: 'Work needed',
        strong_competition: 'Strong competition',
        not_enough_exposure: 'Not enough visibility',
        unknown: 'I don’t know',
        other: 'Other',
      },
      dangerousReason: {
        better_value: 'Better value for money',
        better_condition: 'Better condition',
        better_location: 'Better location',
        better_surface: 'Larger size',
        better_outdoor: 'Better outdoor space',
        better_features: 'Better features',
        more_attractive_price: 'More attractive price',
        other: 'Other',
      },
    },
  },
  documents: {
    common: {
      confidential: 'Confidential study',
      advisor: 'Your adviser',
      contactCard: 'Adviser’s contact card',
      disclaimer:
        'The prices quoted are asking prices, not sale prices. Floor areas and features as advertised, to be checked.',
      yours: (value) => ` (yours: ${value})`,
      days: (days) => `${days} days`,
      since: 'On the market for',
      onMarketFor: (days) => `on the market for ${days} days`,
      livingArea: 'Living area',
      land: 'Land',
      roomsBedrooms: 'Rooms · bedrooms',
      bedrooms: (count) => `${count} bedroom${count > 1 ? 's' : ''}`,
      bedroomsShort: (count) => `${count} bed.`,
      outdoor: 'Outdoor space',
      parking: 'Parking',
      energy: 'EPC · GHG',
      energyLetter: (kind, letter) => `${kind === 'dpe' ? 'EPC' : 'GHG'} ${letter}`,
      floor: 'Floor',
      floorOrdinal: (floor) => (floor === 0 ? 'Ground floor' : `${englishOrdinal(floor)} floor`),
      floorOf: (total) => ` of ${total}`,
      guesses: {
        under: (count, total, percent) =>
          `Your guess was below the asking price for ${count} competing propert${count > 1 ? 'ies' : 'y'} out of ${total}, by ${percent} on average`,
        over: (count, total, percent) =>
          `Your guess was above the asking price for ${count} competing propert${count > 1 ? 'ies' : 'y'} out of ${total}, by ${percent} on average`,
        exact: (count) =>
          `You gave the asking price of ${count} competing propert${count > 1 ? 'ies' : 'y'}`,
      },
    },
    synthesis: {
      seriousShort: { yes: 'Yes', unsure: 'Not sure', no: 'No' },
      seriousQuestion: 'A serious competing property?',
      notConsidered: 'Not competition for you: we did not look at its price.',
      basisCalculated: (count, seen) =>
        `Calculated by your adviser on ${
          count > 1
            ? `the ${count} competing properties they selected`
            : 'the competing property they selected'
        }${seenTogetherEn(count, seen)}`,
      basisAdvisor: (count, seen) =>
        `Price chosen by your adviser, based on ${
          count > 1
            ? `the ${count} competing properties they selected`
            : 'the competing property they selected'
        }${seenTogetherEn(count, seen)}`,
      positionAmongSeen: {
        mostExpensive: 'The most expensive',
        cheapest: 'The cheapest',
        amongMostExpensive: 'Among the most expensive',
        amongCheapest: 'Among the cheapest',
        middle: 'In the middle',
        rank: (rank) => `The ${englishOrdinal(rank)} cheapest`,
        sentence: (where, seen) =>
          `${where}: your property against the ${
            seen > 1 ? `${seen} competing properties` : 'competing property'
          } whose price you saw`,
      },
      notConsideredRow: (label) => `${label} · not competition for you`,
      thePrice: 'The price',
      youImagined: 'Your guess',
      listedShort: 'Asking',
      durationTitle: 'Time on the market',
      knownDrop: (amount) => `Known price reduction: ${amount}`,
      listed: 'Asking price',
      whyYou: 'Why, in your view',
      agreedPrice: 'Your listing price',
      agreedTogether: 'Agreed together',
      afterSeeing: 'After seeing the properties',
      agreedTogetherHint: 'Your listing price, agreed together',
      badge: 'Meeting file',
      coverTitle: 'Our meeting',
      titleDay: (day) => `of ${day}`,
      forSeller: (name) => `For ${name}`,
      propertyTitle: 'Your property',
      propertyHint: 'What we looked at together at the start of the meeting.',
      strengths: 'Its strengths',
      perceivedAtStart: 'Your perceived value, at the start of the meeting',
      competitorsTitle: 'The properties we looked at together',
      competitorsHint: 'In the order of the meeting: what we saw, and what you answered.',
      dpeHint: 'The energy rating of the properties we looked at, and of yours.',
      dpeProperties: (count) => `${count} propert${count > 1 ? 'ies' : 'y'}`,
      dpeReference: (letter) => `Market benchmark: ${letter}.`,
      dangerousTitle: 'The most dangerous competing property, in your view',
      analysisTitle: 'The price analysis',
      analysisHint: 'The asking prices of the properties whose price we looked at together.',
      bandTitle: 'Asking prices, from lowest to highest',
      keyPoint: 'The key point',
      medianAge: 'Median time on the market',
      perSqmTitle: 'Asking prices per m², from lowest to highest',
      median: 'Median',
      pathTitle: 'How your price evolved',
      pathHint:
        'At the start of the meeting, after seeing the market, then the price agreed together.',
      answersTitle: 'Your answers against the asking prices',
      agreedPerSqm: 'Agreed price per m²',
      amongCompared: 'Your price against the competing properties',
      stepsBand: 'The steps against the asking prices of the properties we looked at',
    },
    marketUpdate: {
      download: 'Download as PDF',
      badge: 'Market update',
      coverTitle: 'Market update',
      titleDay: (day) => `of ${day}`,
      sinceMeeting: (day) => `Since our meeting of ${day}`,
      forSeller: (name) => `For ${name}`,
      agreedPrice: 'Price agreed together',
      followed: 'Competing properties followed',
      newcomersCount: 'Newcomers added',
      competitorsTitle: 'The competing properties, since the meeting',
      competitorsHint:
        'For each competing property: its price at the meeting, its price today, and what has become of it.',
      newcomersTitle: 'New on the market since the meeting',
      newcomersHint: (since, from) =>
        `The properties that came onto the market${since ? ` since ${since}` : ' since the meeting'}, ${
          from ? `from ${from} up to your price` : 'at your price or less'
        }, and added by your adviser for comparison.`,
      earlierTitle: 'Added since the meeting',
      earlierHint:
        'Properties already on the market before our meeting, which we had not looked at together: they do not count among the newcomers.',
      rankingTitle: 'Where your price stands',
      noRanking: 'Without a price agreed together, the ranking cannot be calculated.',
      readingTitle: 'How to read this document',
      reading:
        'The prices quoted are asking prices, not sale prices. A listing that has disappeared is not a recorded sale: “likely sale” and the “estimated” negotiation are deduced from how long the property was on the market when it was withdrawn, following the agency’s rule; “probably withdrawn without a sale” means a listing withdrawn after more than 300 days. Nothing here states that a property has sold, nor at what price. Floor areas and features as advertised, to be checked. “On the market since …” is the publication date given by the listing, otherwise the day your adviser added it: never an invented date.',
      dangerousToday: 'The most dangerous today',
      dangerousYours: 'The most dangerous, in your view',
      beforeMeeting: 'On the market before the meeting, not shown then',
      newcomer: 'Newcomer',
      meetingChoice: ' · your choice at the meeting',
      notShown: ' · Not shown at the meeting',
      features: 'Its features against your property',
      newcomerPriceTitle: 'The price, since it came onto the market',
      seenSince: 'On the market since',
      notYetListed: 'not yet on the market at the meeting',
      newcomerNote:
        'Added by your adviser for comparison: it counts in “With the newcomers”, not in “At the meeting” or “Today”.',
      priceTitle: 'The price, since the meeting',
      atMeeting: 'At the meeting',
      unread: 'Not read',
      unreadHint: 'the price at the time was not recorded',
      meetingPriceHint: 'asking price at the meeting',
      todayPrice: 'Today’s price',
      today: 'Today',
      removed: (day, after) =>
        `Withdrawn${day ? ` on ${day}` : ''}${after ? `, after ${after}` : ''}`,
      lastPrice: (price) => `last asking price: ${price}`,
      droppedSeen: (day) => `reduction seen on ${day}`,
      raisedSeen: (day) => `increase seen on ${day}`,
      readOn: (day) => `read on ${day}`,
      conclusion: 'Conclusion',
      gap: 'Difference',
      noConclusion: 'time on the market unknown: no conclusion',
      unchanged: 'price unchanged',
      gapAmount: (amount, lower) => `that is ${amount} ${lower ? 'less' : 'more'}`,
      noGap: 'without a price at the meeting, no difference',
      likelySale: (min, max) => `Estimated sale price: between ${min} and ${max}`,
      likelySaleNote:
        'Deduced from how long it was on the market when withdrawn, following the agency’s rule: nothing says this property has sold, nor at what price.',
      withdrawnNote:
        'More than 300 days on the market when withdrawn: probably withdrawn without a sale.',
      stillListed: 'Still on the market',
      sinceDays: (days) => `for ${days}`,
      perSqmToday: (value) => `${value} today`,
      days: (days, approximate) =>
        `${approximate ? 'about ' : ''}${days} day${days > 1 ? 's' : ''}`,
      withdrawnLabel: 'Probably withdrawn without a sale',
      probableSaleLabel: (min, max) => `Likely sale, estimated negotiation of ${min} to ${max}%`,
      ranking: {
        words: { green: 'No problem', orange: 'Careful', red: 'Danger' },
        legend: { green: 'no problem', orange: 'careful', red: 'danger' },
        legendTiers: [
          { number: '1', sup: 'st', rest: ' third: ' },
          { number: '2', sup: 'nd', rest: ' third: ' },
          { number: '', sup: '', rest: 'last third: ' },
        ],
        youAre: (word) => `${word}: you are `,
        ordinal: (rank) => {
          const lastTwo = rank % 100;
          if (lastTwo >= 11 && lastTwo <= 13) return 'th';
          return { 1: 'st', 2: 'nd', 3: 'rd' }[rank % 10] ?? 'th';
        },
        of: (total) => `of ${total}`,
        atMeeting: 'At the meeting',
        today: 'Today',
        withNewcomers: 'With the newcomers',
        meetingUnread: 'Meeting prices not read',
        noNewcomer: 'No newcomer added',
        searched: (min, max) => `Newcomers searched between ${min} and ${max}`,
        newBadge: 'New',
        dangerousToday: 'The most dangerous today',
        dangerous: 'The most dangerous',
        yourProperty: 'YOUR PROPERTY',
        agreedTogether: 'price agreed together',
        atMeetingPrice: (price) => `At the meeting: ${price}`,
        todayPrice: (price) => `Today: ${price}`,
        tableTitle: 'Ranking, from lowest to highest price',
        tableMeeting: 'Price at the meeting',
        tableToday: 'Price today',
        meetingChoice: 'your choice at the meeting',
        arrivedOn: (day) => `arrived on ${day}`,
        arrivedAfter: 'arrived after the meeting',
        droppedBy: (percent) => `reduced by ${percent}`,
        onMarketFor: (days, approximate) =>
          `on the market for ${approximate ? 'about ' : ''}${days} ${days > 1 ? 'days' : 'day'}`,
        noDrop: 'No competing property has reduced its price since the meeting',
        drops: (count) =>
          `${count} ${count > 1 ? 'competing properties have' : 'competing property has'} reduced their price since the meeting`,
        gone: (count) => `, ${count} ${count > 1 ? 'have' : 'has'} left the market`,
        cheaperNewcomers: (count) =>
          `${count} ${count > 1 ? 'properties have' : 'property has'} come onto the market at a lower price than yours`,
        but: ', but',
        and: ', and',
        below: (amount) => `${amount} below your price`,
        above: (amount) => `${amount} above your price`,
        atYourPrice: 'at your price',
        newDangerous: (newcomer, label, price, where) =>
          ` ${newcomer ? 'A newcomer' : 'Another property'} becomes the most dangerous: ${label}, at ${price}, ${where}.`,
        shortRooms: (label) => label,
      },
      share: {
        message: (url, since) =>
          [
            `Hello, here is the market update${since ? ` since our meeting of ${since}` : ''}: ${url}`,
            'It shows what has changed for the properties we looked at together, and where your price stands.',
          ].join('\n'),
        subject: (day) => (day ? `Market update of ${day}` : 'Market update'),
      },
    },
    marketStudy: {
      print: 'Print',
      badge: 'Market study',
      coverTitle: 'Market study',
      byAdvisor: (name) => `By ${name}`,
      competitorsTitle: 'The properties on the market against yours',
      competitorsHint:
        'Each competing property selected by your adviser: its features against your property, its asking price and how long it has been on the market.',
      noCompetitors: 'No competing property selected yet: the ranking cannot be calculated.',
      priceToday: 'Its price today',
      listing: 'Listing',
      removedOn: (day) => `Withdrawn on ${day}`,
      notRanked: 'it does not count in the ranking',
      alreadyDropped: 'has already reduced its price',
      surface: 'Floor area',
      rooms: 'Rooms',
      studied: 'Competing properties studied',
      proposedPrice: 'proposed price',
      cheapest:
        'your property would be the least expensive of the properties on the market that we studied.',
      priciest:
        'your property would be the most expensive of the properties on the market that we studied.',
      cheaperCount: (count) =>
        `${count} ${count > 1 ? 'properties on the market are' : 'property on the market is'} less expensive than yours.`,
      atPrice: (price, rest) => `At ${price}, ${rest}`,
      noReference:
        'The properties on the market today, from lowest to highest price. Your property will take its place once your adviser has proposed a price.',
      share: {
        message: (url) =>
          [
            `Hello, here is the market study for your property: ${url}`,
            'It shows the properties on the market around yours today, and where your price stands.',
          ].join('\n'),
        subject: (day) => (day ? `Market study of ${day}` : 'Market study'),
      },
      story: ENGLISH_STUDY,
    },
  },
  buyer: {
    screens: {
      answers: { visit: 'I’d like to view it', maybe: 'Maybe', no: 'Not for me' },
      gridAnswers: { visit: 'To view', maybe: 'Maybe', no: 'Not for me' },
      reasons: {
        district: 'The neighbourhood',
        surface: 'The floor area',
        outdoor: 'The outdoor space',
        parking: 'The parking',
        price: 'The price',
        works: 'The work needed',
        photos: 'The photos',
        other: 'Other',
      },
      slots: {
        sat_morning: 'Saturday morning',
        sat_afternoon: 'Saturday afternoon',
        sunday: 'Sunday',
        weekday_day: 'Weekdays, daytime',
        weekday_evening: 'Weekdays, evening',
      },
      mustHave: 'must-have',
      legendMarks: '✓ yes · ≈ close · ✗ no · ? to check together',
      wordsTitle: 'You told me:',
      pitchTitle: 'Why I am suggesting it',
      nextTitle: 'What I will do next',
      connectionLost: 'Connection lost — please try again.',
      kickerSelection: (count) => `Your selection · ${count} propert${count > 1 ? 'ies' : 'y'}`,
      kickerCriteria: 'Your criteria',
      kickerItem: (letter, count) => `Property ${letter} · ${count}`,
      kickerAnswer: 'Your answer',
      finishedOn: (day) => `Finished on ${day}`,
      meetingLabel: 'Buyer meeting',
      noAnswer: 'No answer yet.',
      visit: (count, letters) =>
        `You would like to view ${count > 1 ? 'properties' : 'property'} ${letters}.`,
      when: 'When can you view?',
      hesitate: (count, letters) =>
        `You are unsure about ${count > 1 ? 'properties' : 'property'} ${letters}.`,
      notForYou: (letter) => `Property ${letter}: not for you. Why?`,
      nextStep: (count, letters) =>
        `I will contact the owner${count > 1 ? 's' : ''} of ${letters} and confirm the viewings within 24 hours.`,
      letters: (letters) =>
        letters.length <= 1
          ? (letters[0] ?? '')
          : `${letters.slice(0, -1).join(', ')} and ${letters.at(-1)}`,
      unanswered: (letters, verb) =>
        `${letters.length} propert${letters.length > 1 ? 'ies' : 'y'} without an answer: ${
          letters.length <= 1
            ? (letters[0] ?? '')
            : `${letters.slice(0, -1).join(', ')} and ${letters.at(-1)}`
        }. ${verb === 'finish' ? 'Finish' : 'Send'} anyway?`,
      cancel: 'Cancel',
      finishAnyway: 'Finish anyway',
      sendAnyway: 'Send anyway',
      close: 'Close',
      finish: 'Finish the presentation',
      previous: 'Previous',
      next: 'Next',
      backToGrid: 'Back to the grid',
      gridShort: 'Grid',
      toAvailability: 'Go to time slots',
      availabilityShort: 'Time slots',
      quitTitle: 'Leave the presentation?',
      quitSaved: 'The answers are saved.',
      seeItem: (letter) => `See property ${letter}`,
      why: 'Why?',
      yourSlots: (slots) => `Your time slots: ${slots}`,
      proposeTitle: 'Or suggest a day and time',
      proposeHint: 'Optional · up to three suggestions',
      proposalDay: 'Day',
      proposalTime: 'Time',
      addProposal: '+ Another suggestion',
      removeProposal: 'Remove this suggestion',
      proposalIncomplete: 'Give both the day and the time, or leave the line empty.',
      proposalOutOfRange: 'Choose a time at least an hour ahead, within three months.',
      yourProposals: (moments) => `Your suggestions: ${moments}`,
      proposedMoment: (day, time) => `${day} at ${time}`,
      reasonsSuffix: (reasons) => `: ${reasons}`,
      propertiesForYou: (count) => `${count} propert${count > 1 ? 'ies' : 'y'} for you`,
      advisorLabel: 'Your adviser: ',
      propertiesCount: (count) => `${count} propert${count > 1 ? 'ies' : 'y'}`,
      answeredTitle: 'What you answered:',
      seenTogether: (count, letters) =>
        `${count > 1 ? 'Properties' : 'Property'} ${letters}, which we looked at together.`,
      hereIsWhat: 'Here is what you answered:',
      selectionOf: (day) => `Your selection of ${day}`,
      forYou: 'for you',
      seeSelection: 'See my selection →',
      notYetAnswered: 'You have not answered yet: open a property from the grid.',
      sending: 'Sending…',
      send: 'Send my answer',
      noAnswerYet: 'Answer for at least one property.',
      thanks: 'Thank you, I have received your answer',
      seenTogetherTitle: 'What we looked at together',
      livingHereLink: 'Living here',
      livingHereLinkHint: 'The neighbourhood, schools and shops',
      download: 'Download as PDF',
      presented: 'We looked at this selection together: this link no longer takes answers.',
      alreadyAnswered: 'Thank you, I have received your answer: it cannot be sent again.',
      expired: 'This link is no longer valid.',
      sendFailed: 'Your answer could not be sent. Please try again.',
      proposalsRefused:
        'One of the suggested times is no longer possible: choose a day within three months, at least an hour ahead.',
      confidential: 'Confidential selection',
      criterion: 'Criterion',
      choicesTitle: 'My choices',
      disclaimer:
        'The prices quoted are asking prices. Floor areas and features as advertised, to be checked.',
      tabTitle: 'Your selection',
      propertyFallback: 'Property',
    },
    deck: {
      count: {
        rooms: (n) => `${n} room${n > 1 ? 's' : ''}`,
        bedrooms: (n) => `${n} bedroom${n > 1 ? 's' : ''}`,
        days: (n) => `${n} day${n > 1 ? 's' : ''}`,
      },
      ordinal: (n) => englishOrdinal(n),
      criteria: {
        property_types: 'Type of property',
        cities: 'Towns',
        budget: 'Budget',
        rooms: 'Rooms',
        bedrooms: 'Bedrooms',
        surface: 'Floor area',
        outdoor: 'Outdoor space',
        parking: 'Parking',
        pool: 'Pool',
        floor: 'Floor',
        elevator: 'Lift',
        energy_rating: 'EPC',
        works: 'Work needed',
      },
      nouns: {
        property_types: 'the type of property',
        cities: 'the town',
        budget: 'the price',
        rooms: 'the number of rooms',
        bedrooms: 'the number of bedrooms',
        surface: 'the floor area',
        outdoor: 'the outdoor space',
        parking: 'the parking',
        pool: 'the pool',
        floor: 'the floor',
        elevator: 'the lift',
        energy_rating: 'the EPC',
        works: 'the condition of the property',
      },
      and: (items) =>
        items.length <= 1
          ? (items[0] ?? '')
          : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`,
      row: {
        house: 'House',
        apartment: 'Flat',
        or: ' or ',
        budget: (amount) => `Budget ≤ ${amount}`,
        andMore: (text) => `${text} or more`,
        groundFloorAccepted: 'Ground floor accepted',
        floor: (n) => `${englishOrdinal(n)} floor or above`,
        energy: (letter) => `EPC ${letter} or better`,
        noWorks: 'No work needed',
      },
      judge: {
        check: (label) => `${label}: to check at the viewing`,
        aHouse: 'A house',
        anApartment: 'A flat',
        houseNotFlat: 'A house, not a flat',
        flatNotHouse: 'A flat, not a house',
        inCity: (city) => `In ${city}`,
        outsideCities: (city) => `Outside your towns (${city})`,
        priceToConfirm: 'Price to be confirmed with the owner',
        priceToCheck: 'Price: to check together',
        inBudgetMargin: (amount) => `Within your budget: ${amount} to spare`,
        inBudget: 'Within your budget',
        overNegotiable: (amount) => `${amount} above your budget, negotiable`,
        overBudget: (amount) => `Over budget by ${amount}`,
        asAsked: (said) => `${said}, as requested`,
        insteadOf: (said, wanted) => `${said} instead of ${wanted}`,
        floorInsteadOf: (said, min) => `${said} instead of the ${englishOrdinal(min)}`,
        noOutdoor: 'No outdoor space',
        noParking: 'No parking',
        aPool: 'A pool',
        noPool: 'No pool',
        groundFloor: 'Ground floor',
        floor: (n) => `${englishOrdinal(n)} floor`,
        anElevator: 'A lift',
        noElevator: 'No lift',
        dpe: (letter) => `EPC ${letter}`,
        dpeBeyond: (letter, max) => `EPC ${letter}, below ${max}`,
        worksNeeded: 'Work needed',
        noWorksAnnounced: 'No work mentioned',
      },
      words: {
        house: (rooms) =>
          `A house${rooms != null ? ` with ${rooms} room${rooms > 1 ? 's' : ''}` : ''}`,
        rooms: (rooms) => `A ${rooms}-room property`,
        apartment: 'A flat',
        property: 'A property',
        where: (cities) =>
          cities.length === 0
            ? ''
            : cities.length === 1
              ? ` in ${cities[0]}`
              : ` in ${cities.slice(0, -1).join(', ')} or ${cities[cities.length - 1]}`,
        bedrooms: (n) => `with at least ${n} bedroom${n > 1 ? 's' : ''}`,
        surface: (area) => `of at least ${area}`,
        outdoor: 'with outdoor space',
        parking: 'with parking',
        pool: 'with a pool',
        floor: (n) => `on the ${englishOrdinal(n)} floor or above`,
        elevator: 'with a lift',
        energy: (letter) => `EPC ${letter} or better`,
        noWorks: 'with no work needed',
        budget: (amount) => `up to ${amount}`,
      },
      pitch: {
        pool: 'pool',
        garden: 'garden',
        terrace: 'terrace',
        garage: 'garage',
        at: (city) => `in ${city}`,
        margin: (amount) => `${amount} below your budget`,
        fallback: (ok, total, nouns, many) =>
          `It ticks ${ok} of your ${total} criteria: ${nouns} ${many ? 'are' : 'is'} to look at together.`,
      },
      dated: {
        listedToday: 'Listed today',
        listedFor: (days) => `On the market for ${days} day${days > 1 ? 's' : ''}`,
        drop: (amount, days) =>
          `Price reduced by ${amount}${
            days == null ? '' : days === 0 ? ' today' : ` ${days} day${days > 1 ? 's' : ''} ago`
          }`,
      },
      lead: {
        several: (letters) =>
          `Properties ${letters.slice(0, -1).join(', ')} and ${letters.at(-1)} tick all your criteria.`,
        full: (letter) => `Property ${letter} ticks all your criteria: I suggest we start with it.`,
        most: (letter, ok, total) => `Property ${letter} ticks the most: ${ok} of ${total}.`,
      },
      priceLine: (amount) => `Asking price: ${amount}`,
      seenOn: (day) => `price as of ${day}`,
      criteriaCount: (ok, total) => `${ok} of ${total} criteria`,
    },
    messages: {
      hello: (name) => `Hello ${name},`,
      phrase: (kind, city) => {
        const noun =
          kind === 'house' ? 'the house' : kind === 'apartment' ? 'the flat' : 'the property';
        return city ? `${noun} in ${city}` : noun;
      },
      propertyAt: (address) => `the property at ${address}`,
      has: {
        pool: 'the pool you wanted',
        outdoor: 'outdoor space',
        parking: 'parking',
        elevator: 'a lift',
      },
      withList: (items) => `with ${items.join(', ')}`,
      at: (city) => `in ${city}`,
      selection: (url) => `Your selection: ${url}`,
      proposal: {
        noun: { house: 'a house', apartment: 'a flat' },
        margin: (amount) => `${amount} below your budget`,
        line: (what, margin) => `I have a property for you: ${what}${margin ? `, ${margin}` : ''}.`,
        ask: 'Let me know if you would like to view it.',
        subject: 'A property for you',
      },
      relaunch: {
        ask: (day) => `Have you had a chance to look at the selection I sent on ${day}?`,
        subjectNoun: { house: 'The house', apartment: 'The flat', other: 'The property' },
        fits: (ask, what) =>
          `${ask} ${what} ticks what you are looking for: would you like to view it on Saturday?`,
        noFit: (ask) => `${ask} Let me know which properties you would like to view.`,
        subject: 'Your selection',
      },
      share: {
        message: (url) =>
          [
            `Hello, here are the properties I have selected for you: ${url}`,
            'Let me know which ones you would like to view.',
          ].join('\n'),
        subject: 'Your selection of properties',
      },
      offer: {
        accepted: (property, day, url) => [
          `Good news: the seller accepted your purchase offer for ${property} on ${day}.`,
          url ? `Your offer, signed by you and by the seller: ${url}` : '',
          'I will call you about the next steps with the notary.',
        ],
        refused: (property) => [
          `The seller has not accepted your purchase offer for ${property}.`,
          'I will call you to talk it over and look at the next steps together.',
        ],
        subject: 'Your purchase offer',
      },
      visitConfirm: {
        lines: (property, day, time, url, livingHereUrl) => [
          `I am confirming the viewing of ${property} on ${day} at ${time}.`,
          `Your selection: ${url}`,
          ...(livingHereUrl ? [`Living here, around the property: ${livingHereUrl}`] : []),
          'See you soon,',
        ],
        subject: 'Your viewing',
      },
    },
  },
  sellerVisit: {
    hello: (name) => `Hello ${name},`,
    line: (day, opinion) => `The viewing of your property on ${day}: ${opinion}.`,
    opinions: {
      love: 'the buyer fell in love with it',
      interested: 'the buyer was interested',
      mixed: 'the buyer had mixed feelings',
      not_for_me: 'the property did not win the buyer over',
    },
    liked: (list) => `What they liked: ${list}.`,
    disliked: (list) => `What put them off: ${list}.`,
    closing: 'I will get back to you very soon.',
    subject: 'The viewing of your property',
  },
  sellerVisitRequest: {
    line: 'A buyer would like to view your property.',
    proposals: (list) => `They suggest ${list}.`,
    slotsToo: (list) => `They are also available ${list}.`,
    slotsOnly: (list) => `They are available ${list}.`,
    slots: {
      sat_morning: 'on Saturday morning',
      sat_afternoon: 'on Saturday afternoon',
      sunday: 'on Sunday',
      weekday_day: 'on weekdays during the day',
      weekday_evening: 'on weekday evenings',
    },
    proposalOn: (moment) => moment,
    askSuit: 'Would any of these times suit you?',
    askSuitOne: 'Would this time suit you?',
    askWhen: 'When would you be available for a viewing?',
    subject: 'A viewing of your property',
  },
};
