import type { AcademyLesson } from '../types/domain.ts';

/**
 * Complete 12-lesson Stock Academy curriculum tailored to South African investors.
 * Strictly educational — never promises guaranteed returns or personalised financial advice.
 */
export const ACADEMY_CURRICULUM: AcademyLesson[] = [
  {
    id: 'what-is-a-share',
    order: 1,
    title: 'What is a share?',
    level: 'Beginner',
    readMinutes: 5,
    summary: 'Understand fractional ownership, why companies issue shares, and what owning a share entitles you to.',
    sections: [
      {
        heading: 'Partial ownership in a real business',
        paragraphs: [
          'A share (also called a stock or equity) represents a small unit of ownership in a company. When a business needs capital to build factories, open stores, reduce debt, or invest in technology, it can borrow money or sell shares to investors.',
          'Unlike a bank deposit or a loan, a share does not pay a fixed interest rate or guarantee your original money back. Instead, you participate in the fortunes of the business—both its successes and its setbacks.',
        ],
      },
      {
        heading: 'Common rights of ordinary shareholders',
        paragraphs: [
          'Ordinary shareholders on the Johannesburg Stock Exchange typically receive the right to vote on major corporate decisions (such as appointing directors at an Annual General Meeting) and the right to receive a proportionate share of any dividends the board chooses to declare.',
          'If a company were ever liquidated, ordinary shareholders stand behind lenders, bondholders, and preference shareholders. That higher risk is why share prices move more sharply than savings accounts.',
        ],
      },
    ],
    keyTakeaways: [
      'Owning a share means owning a fraction of an operating business, not just a ticker symbol on a screen.',
      'Companies issue shares to raise capital without taking on fixed debt repayments.',
      'Share prices fluctuate daily and capital is always at risk.',
    ],
    saGlossary: {
      term: 'Ordinary Share',
      definition: 'The standard class of JSE-listed share carrying voting rights and a claim on declared dividends after preference obligations.',
    },
    quiz: [
      {
        question: 'What does buying one ordinary share of a JSE-listed company give you?',
        options: [
          'A guaranteed monthly interest payment',
          'A small fractional ownership stake in that company',
          'A government-insured savings deposit',
          'First claim ahead of all banks if the company closes',
        ],
        correctIndex: 1,
        explanation: 'An ordinary share represents fractional ownership in the underlying company with no guaranteed return.',
      },
      {
        question: 'Why do companies commonly sell shares to the public?',
        options: [
          'To raise capital for growth or operations without fixed loan repayments',
          'Because the JSE forces every South African shop to list',
          'To eliminate all business risk permanently',
          'To avoid publishing financial statements',
        ],
        correctIndex: 0,
        explanation: 'Issuing equity lets businesses raise long-term capital, though it carries ongoing reporting obligations.',
      },
      {
        question: 'In a liquidation, who is repaid before ordinary shareholders?',
        options: [
          'Only the company CEO',
          'Nobody—ordinary shareholders are always paid first',
          'Creditors, lenders, and preference shareholders',
          'Only overseas shareholders',
        ],
        correctIndex: 2,
        explanation: 'Ordinary shareholders sit last in the repayment queue, which reflects equity risk.',
      },
    ],
  },
  {
    id: 'what-is-the-jse',
    order: 2,
    title: 'What is the JSE?',
    level: 'Beginner',
    readMinutes: 5,
    summary: 'Learn how the Johannesburg Stock Exchange operates, its trading hours, indices, and regulatory oversight.',
    sections: [
      {
        heading: 'Africa’s largest regulated stock exchange',
        paragraphs: [
          'Founded in 1887 during the Witwatersrand gold rush, the Johannesburg Stock Exchange (JSE) is now based in Sandton and serves as South Africa’s primary regulated marketplace for equities, ETFs, bonds, and derivatives.',
          'The JSE itself is not a broker—you cannot walk into Sandton and hand over cash to buy shares directly. Instead, investors place orders through authorised equity members (brokers), while Strate handles electronic settlement and custody.',
        ],
      },
      {
        heading: 'Boards, hours, and benchmark indices',
        paragraphs: [
          'Standard continuous equity trading runs Monday to Friday from 09:00 to 16:50 South African Standard Time (SAST), excluding South African public holidays, preceded by an opening auction and followed by a closing auction.',
          'Benchmark indices like the FTSE/JSE Top 40 (J200) and FTSE/JSE All Share (J203) summarise the combined performance of large groups of listed companies so investors can gauge broad market direction.',
        ],
      },
    ],
    keyTakeaways: [
      'The JSE matches buyers and sellers under strict listing and disclosure rules.',
      'Strate is South Africa’s Central Securities Depository, holding electronic share ownership records.',
      'The Financial Sector Conduct Authority (FSCA) supervises market conduct and licensed financial service providers.',
    ],
    saGlossary: {
      term: 'SENS',
      definition: 'Stock Exchange News Service—the JSE’s official platform where listed companies must release price-sensitive announcements.',
    },
    quiz: [
      {
        question: 'When does standard continuous equity trading run on the JSE (excluding SA public holidays)?',
        options: [
          '24 hours a day including weekends',
          'Monday to Friday, 09:00 to 16:50 SAST',
          'Monday to Friday, 14:00 to 22:00 SAST',
          'Only on Saturdays from 08:00 to 12:00',
        ],
        correctIndex: 1,
        explanation: 'Standard JSE continuous trading operates 09:00–16:50 SAST on business days, with opening and closing auctions.',
      },
      {
        question: 'Which organisation handles electronic settlement and custody of JSE shares?',
        options: ['SENS', 'Strate', 'SARS', 'Eskom'],
        correctIndex: 1,
        explanation: 'Strate acts as South Africa’s Central Securities Depository (CSD).',
      },
      {
        question: 'What does the FTSE/JSE Top 40 (J200) track?',
        options: [
          'The 40 oldest family businesses in South Africa',
          'The 40 largest investable companies listed on the JSE by market capitalisation',
          '40 fixed-deposit bank accounts',
          'The 40 highest-yielding savings clubs',
        ],
        correctIndex: 1,
        explanation: 'The Top 40 measures the 40 largest JSE-listed companies ranked by investable market capitalisation.',
      },
    ],
  },
  {
    id: 'how-exchanges-work',
    order: 3,
    title: 'How stock exchanges work',
    level: 'Beginner',
    readMinutes: 6,
    summary: 'Follow the journey of an order from bid and ask prices through matching and T+3 settlement.',
    sections: [
      {
        heading: 'The order book: bids, asks, and spreads',
        paragraphs: [
          'Think of a stock exchange as an organised electronic auction. Buyers submit “bid” prices—the most they are willing to pay. Sellers submit “ask” (or “offer”) prices—the least they are willing to accept.',
          'The gap between the highest bid and the lowest ask is called the bid-ask spread. Widely traded companies tend to have tight spreads and high liquidity, while smaller, thinly traded shares can have wider spreads.',
        ],
      },
      {
        heading: 'Market orders, limit orders, and settlement',
        paragraphs: [
          'A market order seeks immediate execution at the best available price in the order book. A limit order specifies the exact maximum buy price or minimum sell price you will accept—giving price certainty, though the trade may not fill.',
          'On the JSE, standard equity trades settle on a T+3 cycle: three business days after the trade date, legal ownership and cash officially change hands electronically via Strate.',
        ],
      },
    ],
    keyTakeaways: [
      'Share prices are set continuously by supply and demand between real buyers and sellers.',
      'Market orders prioritise speed; limit orders prioritise price control.',
      'JSE equity settlement follows a T+3 business-day cycle through Strate.',
    ],
    saGlossary: {
      term: 'T+3 Settlement',
      definition: 'The standard three-business-day period after a JSE trade executes until cash and shares formally settle.',
    },
    quiz: [
      {
        question: 'What is the bid-ask spread?',
        options: [
          'The annual dividend paid by a company',
          'The difference between the highest buyer bid and the lowest seller ask',
          'The tax charged by SARS on profits',
          'The distance between two exchange buildings',
        ],
        correctIndex: 1,
        explanation: 'The spread reflects the gap between the best price buyers offer and the best price sellers ask.',
      },
      {
        question: 'Which order type lets you set the maximum price you are willing to pay for a share?',
        options: ['Market order', 'Limit order', 'Dividend order', 'Settlement order'],
        correctIndex: 1,
        explanation: 'A limit order caps your purchase price (or sets a floor on your sale price), though execution is not guaranteed.',
      },
      {
        question: 'What does “T+3” mean when trading JSE shares?',
        options: [
          'Prices triple every three years',
          'You must hold a share for three years',
          'Final settlement occurs three business days after the trade date',
          'You can only trade after 3 pm',
        ],
        correctIndex: 2,
        explanation: 'T is the trade date; +3 indicates three business days for electronic delivery versus payment.',
      },
    ],
  },
  {
    id: 'make-and-lose-money',
    order: 4,
    title: 'How investors make and lose money',
    level: 'Beginner',
    readMinutes: 5,
    summary: 'Explore capital gains, dividends, total return, inflation, and the difference between paper and realised losses.',
    sections: [
      {
        heading: 'Two sources of return—and how losses happen',
        paragraphs: [
          'Share investors can earn returns in two main ways: capital growth (selling a share for more than you paid, net of fees and taxes) and dividends (cash or shares distributed out of profits). Combined, they form your total return.',
          'Losses occur when a company’s share price falls below your purchase price—due to weak earnings, rising competition, economic downturns, high debt, currency shifts, or broader market sentiment. If a business goes insolvent, shareholders can lose their entire investment.',
        ],
      },
      {
        heading: 'Unrealised vs realised, plus costs and inflation',
        paragraphs: [
          'While you still hold a share, any gain or loss is “unrealised” (on paper) and changes with every market move. It becomes “realised” only when you sell. Remember that brokerage fees, statutory taxes, and inflation also reduce your real-world return.',
          'In rand terms, consider both currency strength (many JSE companies earn revenue offshore) and South African inflation when judging whether an investment grew your purchasing power.',
        ],
      },
    ],
    keyTakeaways: [
      'Total return = capital gain or loss + dividends received − fees and taxes.',
      'Returns are never guaranteed; equity markets regularly experience sharp drawdowns.',
      'Buying at a sensible price relative to fundamentals and controlling fees matters over time.',
    ],
    saGlossary: {
      term: 'Capital Gains Tax (CGT)',
      definition: 'Tax levied on realised profit when disposing of an asset above applicable annual exclusions, according to current SARS rules.',
    },
    quiz: [
      {
        question: 'What are the two primary ways equity investors can earn returns?',
        options: [
          'Fixed lottery payouts and bank rebates',
          'Capital growth and dividends',
          'Brokerage fees and transfer taxes',
          'Guaranteed government bonuses and loans',
        ],
        correctIndex: 1,
        explanation: 'Total equity return combines price appreciation (capital gains) and dividends, minus costs and taxes.',
      },
      {
        question: 'When does an unrealised (“paper”) gain become a realised gain?',
        options: [
          'As soon as you add the share to a watchlist',
          'When you actually sell the shares',
          'Whenever a news headline mentions the company',
          'Every Friday at 17:00 automatically',
        ],
        correctIndex: 1,
        explanation: 'Gains and losses are only locked in (realised) upon selling the holding.',
      },
      {
        question: 'If you invest R1,000 in a single listed share, what is the maximum amount you can lose if it goes bankrupt?',
        options: ['R100', 'R500', 'R1,000 (your entire invested capital)', 'Nothing, because losses are refunded'],
        correctIndex: 2,
        explanation: 'With ordinary unleveraged shares, you can lose up to 100% of the capital invested in that company.',
      },
    ],
  },
  {
    id: 'dividends-explained',
    order: 5,
    title: 'Dividends & key dates',
    level: 'Beginner',
    readMinutes: 5,
    summary: 'Learn how JSE companies declare dividends, the meaning of LDT and ex-dividend dates, and Dividend Withholding Tax.',
    sections: [
      {
        heading: 'How dividends work',
        paragraphs: [
          'When a profitable company generates more cash than it needs to reinvest in operations, its board of directors may declare a dividend—a distribution paid per share owned. On the JSE, many established companies declare interim (half-year) and final (full-year) dividends.',
          'Dividends are strictly optional. Even a company with a long history of paying dividends can reduce or suspend them during tough periods. Always distinguish company-declared dividends from user-recorded payments in your tracker.',
        ],
      },
      {
        heading: 'Important JSE dividend dates & tax',
        paragraphs: [
          'Four dates matter: the Declaration Date (announced on SENS), the Last Day to Trade (LDT—the final day to buy and qualify), the Ex-Dividend Date (the next business day; new buyers no longer receive that payout, and the share price often adjusts downward by roughly the dividend amount), and the Payment Date (cash hits your account).',
          'In South Africa, local cash dividends paid to individual resident investors in standard accounts are generally subject to 20% Dividend Withholding Tax (DWT), withheld before payout (subject to exemptions such as qualifying Tax-Free Savings Accounts—always confirm current SARS rules).',
        ],
      },
    ],
    keyTakeaways: [
      'A high historical dividend yield can sometimes signal a falling share price or an unsustainable payout.',
      'To receive an upcoming JSE dividend, you must hold the share before the ex-dividend date (by LDT).',
      'Future dividends are never guaranteed.',
    ],
    saGlossary: {
      term: 'Ex-Dividend Date',
      definition: 'The first trading day on which purchasing a share does not entitle the buyer to the most recently declared dividend.',
    },
    quiz: [
      {
        question: 'If you buy a share ON its ex-dividend date, do you receive the already-declared dividend?',
        options: [
          'Yes, always',
          'Yes, but only half',
          'No—you must have bought on or before the Last Day to Trade (LDT)',
          'Only if you call the company directly',
        ],
        correctIndex: 2,
        explanation: 'Shares trade “ex” (without) the upcoming dividend starting on the ex-dividend date.',
      },
      {
        question: 'Are JSE companies legally forced to keep paying the same dividend every year?',
        options: [
          'Yes, by the JSE',
          'No—dividends are declared at the board’s discretion and can be cut or suspended',
          'Yes, unless inflation drops',
          'Only for the first ten years',
        ],
        correctIndex: 1,
        explanation: 'Boards review earnings, cash flow, and capital needs before declaring each dividend.',
      },
      {
        question: 'What happens to a company’s share price mechanically on the ex-dividend date (all else equal)?',
        options: [
          'It tends to drop by roughly the dividend amount because cash is leaving the business',
          'It automatically doubles',
          'It freezes for a week',
          'It converts into US dollars',
        ],
        correctIndex: 0,
        explanation: 'Because new buyers no longer receive the payout, the market typically reflects the cash leaving the company.',
      },
    ],
  },
  {
    id: 'etfs-explained',
    order: 6,
    title: 'ETFs & exchange-traded products',
    level: 'Intermediate',
    readMinutes: 6,
    summary: 'See how JSE-listed ETFs bundle dozens or hundreds of companies into one rand-denominated share.',
    sections: [
      {
        heading: 'One ticker, a whole basket of assets',
        paragraphs: [
          'An Exchange-Traded Fund (ETF) is an investment fund traded on the stock exchange just like an individual share. Most ETFs passively track an index—such as the FTSE/JSE Top 40, the MSCI World Index, or a bond index—giving instant diversification in a single transaction.',
          'South African investors can even gain international equity exposure in rands through JSE-listed global feeder ETFs (for example, Satrix or Sygnia global index ETFs), though these carry both equity market risk and ZAR exchange-rate risk.',
        ],
      },
      {
        heading: 'Checking the TER and ETF structure',
        paragraphs: [
          'Every ETF charges an ongoing management fee reflected inside its Total Expense Ratio (TER) and Total Investment Charge (TIC). Even small fee differences compound noticeably over decades.',
          'Also check whether an exchange-traded product is a physically backed ETF (holding the underlying securities in a regulated trust) or an Exchange-Traded Note (ETN, which is a debt obligation carrying issuer credit risk).',
        ],
      },
    ],
    keyTakeaways: [
      'ETFs provide broad diversification and intraday exchange liquidity at transparent TER costs.',
      'Rand-denominated global ETFs move with both offshore markets and the ZAR exchange rate.',
      'Always read the issuer’s Minimum Disclosure Document (MDD) before investing.',
    ],
    saGlossary: {
      term: 'TER (Total Expense Ratio)',
      definition: 'The annualised percentage of an ETF’s assets deducted to cover management and operating costs, quoted on its MDD fact sheet.',
    },
    quiz: [
      {
        question: 'What is the main advantage of buying a broad index ETF compared with a single company share?',
        options: [
          'It guarantees positive returns every month',
          'It spreads exposure across many companies in one transaction',
          'It charges zero brokerage fees forever',
          'It is immune to market crashes',
        ],
        correctIndex: 1,
        explanation: 'An ETF reduces single-company risk through diversification, though it still rises and falls with the broader market.',
      },
      {
        question: 'What extra risk applies to a JSE-listed global ETF priced in rands?',
        options: [
          'Exchange-rate (currency) movement risk alongside equity market risk',
          'No risk at all',
          'Only South African load-shedding risk',
          'Risk that the rand disappears overnight',
        ],
        correctIndex: 0,
        explanation: 'If the rand strengthens sharply, a rand-denominated offshore ETF can fall in rand terms even if the foreign index is flat.',
      },
      {
        question: 'What does TER stand for?',
        options: [
          'Total Equity Return',
          'Total Expense Ratio',
          'Tax Exemption Rate',
          'Trading Execution Rule',
        ],
        correctIndex: 1,
        explanation: 'TER measures the ongoing annual percentage cost of running the fund.',
      },
    ],
  },
  {
    id: 'risk-and-diversification',
    order: 7,
    title: 'Risk and diversification',
    level: 'Intermediate',
    readMinutes: 6,
    summary: 'Separate company-specific risk from market risk, and learn how spreading exposure reduces fragility.',
    sections: [
      {
        heading: 'Types of investment risk',
        paragraphs: [
          'Unsystematic (company-specific) risk affects one business or sector—like a strike at a single mine, a product recall, or poor management decisions. Systematic (market) risk affects almost the entire market at once—such as recessions, global crises, or sharp interest-rate hikes.',
          'Diversification can greatly reduce company-specific risk, because one company’s stumble has a smaller effect on the whole portfolio. However, diversification cannot eliminate systematic market risk completely.',
        ],
      },
      {
        heading: 'True diversification vs “fake” diversification',
        paragraphs: [
          'Holding five South African bank shares is not full diversification—they all react heavily to the same local interest rates and domestic economy. Meaningful diversification spreads across sectors (financials, staples, healthcare, resources, technology), geographies, and often asset classes (equities, bonds, cash) aligned with your time horizon.',
        ],
      },
    ],
    keyTakeaways: [
      'Higher potential returns come with higher volatility and risk of loss.',
      'Diversification lowers single-company blow-up risk but cannot remove market-wide downturns.',
      'Only invest money in shares that you do not need in the short term.',
    ],
    saGlossary: {
      term: 'Volatility',
      definition: 'The degree to which an asset’s price fluctuates up and down over a given period.',
    },
    quiz: [
      {
        question: 'Which portfolio is better diversified?',
        options: [
          'Four different South African retail banks',
          'One gold miner',
          'A mix of local equities across different sectors, offshore exposure, and cash/bonds',
          'Two tickers that track the exact same index',
        ],
        correctIndex: 2,
        explanation: 'Combining different sectors, regions, and asset classes reduces reliance on a single economic driver.',
      },
      {
        question: 'Which type of risk is hardest to diversify away inside an all-equity portfolio?',
        options: [
          'One factory having a fire',
          'A single CEO resigning',
          'Broad market-wide (systematic) economic recessions',
          'One retailer losing a supplier',
        ],
        correctIndex: 2,
        explanation: 'Systematic risk affects most equities simultaneously and cannot be eliminated merely by adding more shares.',
      },
      {
        question: 'Does holding 20 diversified shares guarantee you will never lose money?',
        options: [
          'Yes, 20 shares removes all risk',
          'No—the entire stock market can still decline',
          'Yes, as long as they are on the JSE',
          'Yes, if you hold for one month',
        ],
        correctIndex: 1,
        explanation: 'Diversification manages concentration risk; it never guarantees gains or eliminates market declines.',
      },
    ],
  },
  {
    id: 'long-term-investing',
    order: 8,
    title: 'Long-term investing & compounding',
    level: 'Intermediate',
    readMinutes: 5,
    summary: 'Understand time horizon, rand-cost averaging, reinvesting dividends, and avoiding emotional chasing.',
    sections: [
      {
        heading: 'How compounding builds slowly, then meaningfully',
        paragraphs: [
          'Compounding happens when your reinvested earnings generate their own earnings over time. Because early gains look small, impatient investors often abandon sensible plans—yet patience, consistent contributions, and reinvested dividends are where compounding does most of its heavy lifting.',
          'Note that compounding also works in reverse for high fees and high-interest debt.',
        ],
      },
      {
        heading: 'Rand-cost averaging & Tax-Free Savings context',
        paragraphs: [
          'Rand-cost averaging means investing a steady fixed rand amount on a regular schedule (for instance, every payday) regardless of whether prices are temporarily up or down. You naturally buy fewer shares when prices are high and more when prices are low, helping remove emotional timing pressure—though it does not guarantee a profit.',
          'South African residents may also read up on Tax-Free Savings Accounts (TFSAs), which allow qualifying investments to grow free of dividends tax, interest tax, and CGT within annual and lifetime contribution caps set by National Treasury and SARS (always verify current statutory limits and never over-contribute, as penalties apply).',
        ],
      },
    ],
    keyTakeaways: [
      'Equities are generally suited to longer time horizons (often 5+ years) to weather downturns.',
      'Reinvesting dividends historically accounts for a large share of long-term equity total returns.',
      'Always verify current SARS TFSA limits before contributing, and beware over-contribution penalties.',
    ],
    saGlossary: {
      term: 'Rand-Cost Averaging',
      definition: 'Investing a consistent rand amount at regular intervals rather than trying to time a single market low.',
    },
    quiz: [
      {
        question: 'What is rand-cost averaging?',
        options: [
          'Waiting until the market crashes before ever investing',
          'Investing a fixed rand amount on a regular schedule regardless of short-term price swings',
          'Buying only shares priced under R10',
          'Selling your shares whenever they drop 1%',
        ],
        correctIndex: 1,
        explanation: 'Regular fixed-rand investing buys more units when prices dip and fewer when prices rise, reducing timing stress.',
      },
      {
        question: 'Why do educators typically suggest a longer time horizon for share investing?',
        options: [
          'Because short-term stock prices are volatile and can fall sharply right when you need cash',
          'Because the JSE locks your money for ten years',
          'Because dividends are only paid once a decade',
          'Because short-term gains are illegal',
        ],
        correctIndex: 0,
        explanation: 'A longer horizon helps investors avoid being forced to sell during a temporary market downturn.',
      },
      {
        question: 'What else compounds alongside investment returns over decades?',
        options: ['Nothing else', 'Only government holidays', 'Ongoing fees and expenses', 'Only stock ticker symbols'],
        correctIndex: 2,
        explanation: 'Keeping brokerage fees and ETF TERs reasonable preserves more of your capital to compound.',
      },
    ],
  },
  {
    id: 'brokerage-and-fees',
    order: 9,
    title: 'Brokerage accounts and trading fees',
    level: 'Intermediate',
    readMinutes: 6,
    summary: 'Know how to verify an FSCA-authorised broker and calculate statutory JSE trading costs.',
    sections: [
      {
        heading: 'Choosing an authorised South African broker',
        paragraphs: [
          'Before funding any brokerage account, confirm the provider is properly authorised by the Financial Sector Conduct Authority (FSCA) and check its FSP number directly on the official FSCA website. Stock Master SA never collects your investment funds or asks for your brokerage password.',
          'Compare account minimums, monthly platform fees, brokerage commission percentages (and any minimum per-trade fee, which can heavily penalise tiny R100 trades), fractional-share support, and tax certificate (IT3b/IT3c) reporting.',
        ],
      },
      {
        heading: 'Common JSE transaction charges',
        paragraphs: [
          'When buying or selling JSE shares, typical line items on a broker contract note include: Brokerage commission (plus 15% VAT), Securities Transfer Tax (STT—generally 0.25% on ordinary share purchases, not on sales or qualifying ETFs), Strate settlement fees, and the tiny FSCA Investor Protection Levy (IPL).',
          'Always review your broker’s current official fee schedule, and track every fee inside My Portfolio so your cost basis and realised profit stay accurate.',
        ],
      },
    ],
    keyTakeaways: [
      'Verify a broker’s FSP licence directly with the FSCA before depositing a single rand.',
      'Minimum per-trade brokerage fees can consume a large percentage of very small orders.',
      'Never share your brokerage password with any third-party app or person.',
    ],
    saGlossary: {
      term: 'STT (Securities Transfer Tax)',
      definition: 'A statutory South African tax (currently 0.25% on standard equity purchases) collected when buying JSE shares; verify current SARS rates.',
    },
    quiz: [
      {
        question: 'If a broker charges a R50 minimum fee per trade, what percentage fee do you pay on a R250 purchase?',
        options: ['0.25%', '2%', '20%', '5%'],
        correctIndex: 2,
        explanation: 'R50 divided by R250 is 20%—meaning the share would need to jump 25% just to break even before selling costs.',
      },
      {
        question: 'On a standard JSE ordinary share trade, when does STT typically apply?',
        options: ['On purchases (buys)', 'Only on dividends', 'Only on weekends', 'Never on ordinary shares'],
        correctIndex: 0,
        explanation: 'Securities Transfer Tax applies on the transfer (purchase) of ordinary listed shares; qualifying ETFs are exempt.',
      },
      {
        question: 'Should you ever type your brokerage account password into a third-party tracker or message it to an agent?',
        options: [
          'Yes, for faster customer service',
          'Only on WhatsApp',
          'Never—only use official authorised broker login or tokenised partner connections',
          'Yes, if they promise higher returns',
        ],
        correctIndex: 2,
        explanation: 'Sharing brokerage passwords exposes your account to theft and violates security standards.',
      },
    ],
  },
  {
    id: 'reading-financial-statements',
    order: 10,
    title: 'Reading company financial statements',
    level: 'Advanced',
    readMinutes: 7,
    summary: 'Decode the income statement, balance sheet, and cash flow statement, plus P/E, EPS, and debt ratios.',
    sections: [
      {
        heading: 'The three core statements',
        paragraphs: [
          'Every listed company publishes audited financial results containing three connected statements. The Income Statement shows revenue, expenses, and net profit over a period (such as 6 or 12 months). The Balance Sheet is a snapshot on one date showing Assets = Liabilities + Shareholders’ Equity.',
          'The Cash Flow Statement tracks real cash moving in and out across operating, investing, and financing activities. A company can show accounting profit while running low on cash—so always inspect operating cash flow alongside net profit.',
        ],
      },
      {
        heading: 'Common valuation & health ratios—and their traps',
        paragraphs: [
          'Earnings Per Share (EPS) divides profit attributable to shareholders by the weighted-average number of shares. On the JSE, companies are also required to report Headline Earnings Per Share (HEPS), which strips out certain once-off gains or losses for clearer year-on-year comparison.',
          'The Price-to-Earnings (P/E) ratio compares share price to EPS. Never compare ratios computed from incompatible currencies, mismatched reporting periods, or negative earnings. Likewise, standard debt-to-equity does not apply neatly to deposit-taking banks.',
        ],
      },
    ],
    keyTakeaways: [
      'Always check the reporting period, currency, and source for every financial metric.',
      'HEPS is a JSE-required measure that strips out certain one-off items from EPS.',
      'Never calculate P/E when earnings are missing, zero, or negative.',
    ],
    saGlossary: {
      term: 'HEPS',
      definition: 'Headline Earnings Per Share—a mandatory JSE metric excluding specified re-measurements (such as once-off asset sales) to show core trading earnings.',
    },
    quiz: [
      {
        question: 'Which financial statement is a snapshot of assets, liabilities, and equity on a single date?',
        options: ['Income Statement', 'Balance Sheet', 'Cash Flow Statement', 'SENS Headline Feed'],
        correctIndex: 1,
        explanation: 'The balance sheet captures financial position at one point in time (Assets = Liabilities + Equity).',
      },
      {
        question: 'Why does the JSE require listed companies to report HEPS?',
        options: [
          'To hide company debt',
          'To exclude certain once-off items so investors can better compare recurring earnings',
          'To replace the balance sheet',
          'To predict next year’s exact share price',
        ],
        correctIndex: 1,
        explanation: 'HEPS removes defined re-measurements like impairments or once-off gains on selling a building.',
      },
      {
        question: 'Why shouldn’t you compute a P/E ratio from a ZAR share price and a USD EPS without converting properly?',
        options: [
          'Because mixing currencies produces a meaningless, distorted ratio',
          'Because ZAR and USD are always equal',
          'Because ratios do not use division',
          'Because USD cannot be divided by two',
        ],
        correctIndex: 0,
        explanation: 'Every ratio requires compatible units, currencies, and matching reporting periods.',
      },
    ],
  },
  {
    id: 'understanding-market-charts',
    order: 11,
    title: 'Understanding market charts',
    level: 'Advanced',
    readMinutes: 6,
    summary: 'Read price trends, timeframes, volume, and log vs linear scales without falling for hindsight traps.',
    sections: [
      {
        heading: 'Price, timeframe, and scale matter',
        paragraphs: [
          'A line or area chart plots closing prices across a chosen timeframe—such as 1 month, 3 months, 6 months, or 1 year. Zooming in too tightly makes normal 1% daily noise look dramatic; zooming out shows the broader trend and past drawdowns.',
          'Pay close attention to the Y-axis. A chart that starts at R95 instead of R0 makes a move from R98 to R100 look huge visually, even though it is only roughly 2%. Always read percentage changes, not just line steepness.',
        ],
      },
      {
        heading: 'Volume and the limits of historical charts',
        paragraphs: [
          'Trading volume counts how many shares changed hands during a session. Large price moves accompanied by unusually high volume often follow earnings releases or major SENS announcements.',
          'Crucially, a historical chart shows where a share has been—never a guarantee of where it is going next. Treat chart patterns with healthy scepticism and verify the underlying business news.',
        ],
      },
    ],
    keyTakeaways: [
      'Always check the timeframe, currency, data status (delayed, EOD, or sample), and Y-axis range.',
      'Compare percentage returns rather than raw rand price changes across different companies.',
      'Past performance does not guarantee future results.',
    ],
    saGlossary: {
      term: 'Volume',
      definition: 'The total number of shares of a security traded during a specific time period, such as one JSE session.',
    },
    quiz: [
      {
        question: 'Share A rises from R10 to R12. Share B rises from R1,000 to R1,020. Which had the larger percentage gain?',
        options: ['Share A (+20%)', 'Share B (+2%)', 'Both gained the same percentage', 'Cannot be determined'],
        correctIndex: 0,
        explanation: 'A R2 move on R10 is +20%, whereas a R20 move on R1,000 is +2%.',
      },
      {
        question: 'What does a chart’s trading volume measure?',
        options: [
          'How loud the exchange floor is',
          'The total number of shares traded during the period',
          'The company’s total cash in the bank',
          'The dividend percentage',
        ],
        correctIndex: 1,
        explanation: 'Volume reflects how many shares changed hands between buyers and sellers.',
      },
      {
        question: 'Can a historical price chart guarantee next month’s share price?',
        options: ['Yes, if you use a 1-year chart', 'Yes, using moving averages', 'No—historical charts record the past, not future certainty', 'Only on Mondays'],
        correctIndex: 2,
        explanation: 'Market prices respond to new information, earnings, and sentiment; past charts never guarantee future returns.',
      },
    ],
  },
  {
    id: 'investment-scams-sa',
    order: 12,
    title: 'Avoiding investment scams in South Africa',
    level: 'Advanced',
    readMinutes: 6,
    summary: 'Spot guaranteed-return traps, WhatsApp/Telegram signal groups, cloned brokers, and check FSCA licences.',
    sections: [
      {
        heading: 'Classic red flags to watch for',
        paragraphs: [
          'Fraudsters frequently target aspiring South African investors via social media, WhatsApp, and Telegram. The single loudest red flag is a promise of “guaranteed”, “risk-free”, or unusually high weekly/monthly returns (such as “double your R500 in 48 hours” or “30% guaranteed monthly profit”).',
          'Other warning signs include high-pressure countdown timers, requests to send money via eWallet, vouchers, crypto, or an individual’s personal bank account, and demands to pay an “unlock fee” or “tax release fee” before withdrawing supposed profits.',
        ],
      },
      {
        heading: 'How to protect yourself and report fraud',
        paragraphs: [
          'Always verify an FSP licence number independently on the official FSCA website (fsca.co.za)—never trust a screenshot or a link supplied by a recruiter, because scammers clone the names of legitimate South African banks and brokers.',
          'If you encounter a suspected scam, stop sending funds immediately, keep screenshots of communications, check FSCA public warnings, and report the matter to the FSCA, your bank’s fraud desk, and SAPS. You can also flag suspicious listings or data inside Stock Master SA.',
        ],
      },
    ],
    keyTakeaways: [
      'No legitimate regulated equity investment offers guaranteed high short-term profits.',
      'Never deposit investment money into a personal bank account, eWallet, or unknown crypto wallet.',
      'Verify every FSP licence independently on fsca.co.za.',
    ],
    saGlossary: {
      term: 'FSP Number',
      definition: 'The Financial Services Provider licence number issued by the FSCA to authorised firms; always check the firm name, products, and status directly on fsca.co.za.',
    },
    quiz: [
      {
        question: 'A Telegram group offers “guaranteed 25% weekly returns on JSE trading” if you send R1,000 via eWallet. What should you do?',
        options: [
          'Invest R1,000 immediately to test it',
          'Treat it as a classic scam, do not send money, and verify/report it to the FSCA',
          'Borrow R10,000 to invest more',
          'Share your banking PIN so they can trade faster',
        ],
        correctIndex: 1,
        explanation: 'Guaranteed high weekly returns and personal/eWallet deposits are hallmark indicators of investment fraud.',
      },
      {
        question: 'How should you verify whether a broker’s FSP number is genuine?',
        options: [
          'Trust a PDF certificate sent on WhatsApp',
          'Check it directly on the official FSCA website (fsca.co.za) and confirm the exact legal name',
          'Ask the recruiter if they are honest',
          'Check how many likes their social media post has',
        ],
        correctIndex: 1,
        explanation: 'Scammers routinely forge certificates and clone real FSP names; independent verification on fsca.co.za is essential.',
      },
      {
        question: 'An online platform shows fake huge profits on screen and demands you deposit R3,000 more as a “withdrawal tax” first. What is happening?',
        options: [
          'Standard JSE procedure',
          'Advance-fee scam—do not send more money',
          'Normal Strate T+3 settlement',
          'A routine dividend payout',
        ],
        correctIndex: 1,
        explanation: 'Legitimate SA brokers do not demand extra advance deposits to unlock your own balance.',
      },
    ],
  },
];
