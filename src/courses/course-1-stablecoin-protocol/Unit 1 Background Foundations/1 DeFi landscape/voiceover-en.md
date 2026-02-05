# DeFi Landscape Voiceover (EN)

## Segment 01
This is a preview from HackQuest.io's Stablecoin Protocol course.

## Segment 02
In this lesson and the full course, you will build a stablecoin system using advanced smart contract techniques.

## Segment 03
We will touch advanced fuzzing and testing and focus on system mechanics.

## Segment 04
This section assumes you already know core blockchain and DeFi fundamentals.

## Segment 05
Alright, welcome back, and welcome to the DeFi section of this course.

## Segment 06
In the HackQuest DeFi module, you will see the codebase we use throughout the course.

## Segment 07
Now, I have to say this up front. DeFi is a massive topic.

## Segment 08
It deserves a full course, so here we do a focused overview for context.

## Segment 09
We will cover what DeFi is, what it enables, and a few of the most important apps.

## Segment 10
A great place to get a snapshot of the ecosystem is DeFi Llama.

## Segment 11
There you can see total value locked, dominant apps, and leading protocols.

## Segment 12
Let us look at the current top five. Lido is a liquid staking platform.

## Segment 13
MakerDAO is a CDP protocol that creates stablecoins. That is exactly what we will build.

## Segment 14
Aave is a lending and borrowing protocol, an on-chain credit market.

## Segment 15
Curve is a decentralized exchange that specializes in stablecoin swaps.

## Segment 16
Uniswap is the general purpose exchange for swapping tokens and other assets.

## Segment 17
If you understand a handful of these top protocols, the rest of the list becomes easier to navigate.

## Segment 18
You start to see specialized categories and more advanced designs as you go deeper.

## Segment 19
The value of DeFi is access to sophisticated financial primitives in a decentralized setting.

## Segment 20
We assume you are comfortable with core financial terms, so we focus on protocol structure.

## Segment 21
The goal here is orientation, not an exhaustive taxonomy.

## Segment 22
From an engineering standpoint, DeFi is one of the most important areas that smart contracts enable.

## Segment 23
For optional reading, Bankless and MetaMask Learn cover ecosystem context and wallet safety.

## Segment 24
Many concepts from Web2 finance map cleanly into DeFi, especially risk, collateral, and liquidity.

## Segment 25
Hands-on familiarity with Aave and Uniswap helps build intuition.

## Segment 26
Let us open the Aave app to anchor a few concepts.

## Segment 27
We connect a wallet on Sepolia for demonstration.

## Segment 28
Notice the small IPFS indicator in Brave. This app is also hosted on IPFS.

## Segment 29
That is decentralization in practice.

## Segment 30
If we scroll down, we can supply assets and earn interest on them.

## Segment 31
For example, if we supply USDC, a dollar-pegged stablecoin, we might earn a few percent.

## Segment 32
Conceptually, that resembles a money market account.

## Segment 33
The interest comes from people borrowing those assets.

## Segment 34
So if you supply assets, you earn interest. If you borrow assets, you pay interest.

## Segment 35
This is permissionless banking, open to anyone.

## Segment 36
Now, Uniswap is another great app.

## Segment 37
It lets you swap tokens easily. For example, you could swap ETH for the Aave governance token.

## Segment 38
Uniswap is a permissionless decentralized exchange that opens access to markets in a more transparent and fair way.

## Segment 39
For course labs, we use testnets where possible.

## Segment 40
Not every market is mirrored on testnets, so mainnet remains the full reference.

## Segment 41
Advanced strategies like leverage, quant-style trades, and flash loans exist, but they are beyond this lesson.

## Segment 42
They are powerful tools with distinct risk profiles.

## Segment 43
Also, do not do heavy DeFi activity on Ethereum mainnet unless you have to. Fees can be high.

## Segment 44
Instead, use cheaper networks like Polygon, Optimism, or Arbitrum.

## Segment 45
That is why Layer 2s exist. They reduce cost and improve throughput.

## Segment 46
Another important topic in DeFi is MEV, or maximal extractable value.

## Segment 47
The idea is that validators can reorder transactions inside a block to extract profit.

## Segment 48
There are many approaches to make MEV fairer, and protocols like Flashbots are leading that research.

## Segment 49
Flashbots also publishes standard references if you want to go deeper later.

## Segment 50
Now, the core project we will build in this course is a stablecoin system.

## Segment 51
Stablecoins are advanced, so we will define them clearly in a dedicated section.

## Segment 52
That will help clear up common misconceptions and anchor the design space.

## Segment 53
Our project is loosely based on MakerDAO and DAI, the most famous decentralized stablecoin system.

## Segment 54
This project is for learning and is not production audited.

## Segment 55
It is the most advanced build in the course, spanning upgrades, governance, and security.

## Segment 56
If you finish it and understand it deeply, you will have a strong foundation.

## Segment 57
Move deliberately and focus on system comprehension.

## Segment 58
If you want a refresher, use the pre-lesson reading list inside HackQuest.

## Segment 59
It covers the minimal context we assume in this unit.

## Segment 60
DeFi is permissionless, open source finance.

## Segment 61
It offers an alternative to opaque centralized institutions and products that do not serve users well.

## Segment 62
That history is a big part of why DeFi matters.

## Segment 63
Alright, let us take a quick tour of the code, then jump into the stablecoin video.

## Segment 64
In the repo, inside src, you will find two main contracts.

## Segment 65
The first is DecentralizedStableCoin.sol, a minimal ERC20 with burn and mint features.

## Segment 66
The main logic lives in DSCEngine.sol. It controls how the stablecoin works.

## Segment 67
You deposit collateral, mint DSC, redeem collateral, burn DSC, and handle liquidations.

## Segment 68
If you see lots of comments and NatSpec, that is intentional. They explain the system.

## Segment 69
There is a test folder with unit tests, oracle utilities, mocks, and fuzz tests.

## Segment 70
We also have invariant tests. Those separate average Solidity devs from truly advanced ones.

## Segment 71
The scripts are simple and mostly handle deployment.

## Segment 72
We use Chainlink price feeds to value the collateral.

## Segment 73
That is the high level overview. Everything you need is in the repo, and questions belong in the course discussions.

## Segment 74
One reason I care about stablecoins is that they are a core DeFi primitive.

## Segment 75
Web3 needs a better, more reliable money layer. The current solutions are not good enough yet.

## Segment 76
I hope this motivates some of you to build something better.

## Segment 77
Now, let us jump into the stablecoin explainer and take it step by step.

## Segment 78
When you research stablecoins, you will see a lot of misleading information. We are here to clear that up.

## Segment 79
We will cover what stablecoins are, why they matter, the main categories, and how the top designs work.

## Segment 80
This section is concise and technical. Take notes and track the definitions.

## Segment 81
We will move through the concepts quickly, but each one matters.

## Segment 82
At the highest level, a stablecoin is a crypto asset with relatively stable purchasing power.

## Segment 83
That is the key idea. Purchasing power should not swing wildly from day to day.

## Segment 84
You will often hear that stablecoins are pegged to a currency, a commodity, or a financial instrument.

## Segment 85
That description is a decent starting point, but it is not the full story.

## Segment 86
Consider a volatile asset: its purchasing power can shift materially over short horizons.

## Segment 87
That makes it a weak unit for stable pricing or liabilities.

## Segment 88
A stable unit of account requires low variance in purchasing power.

## Segment 89
Stablecoins target that stability through specific design choices.

## Segment 90
High volatility assets are poor references for everyday pricing.

## Segment 91
Stablecoins aim to keep purchasing power within a narrow band.

## Segment 92
If you retain that intuition, the rest of the taxonomy becomes easier.

## Segment 93
Now, why do we care about stablecoins? Because money is infrastructure.

## Segment 94
We use it to coordinate pricing, settlement, and risk.

## Segment 95
In society, low volatility money needs to do three things well.

## Segment 96
In web3, we need a crypto version of the same thing.

## Segment 97
The three functions of money are store of value, unit of account, and medium of exchange.

## Segment 98
Store of value means you can preserve purchasing power over time.

## Segment 99
Assets with decay or high volatility are weak stores of value.

## Segment 100
Unit of account means we price things in a consistent way.

## Segment 101
If the unit swings, pricing, accounting, and risk management become unstable.

## Segment 102
Medium of exchange means we can settle transactions efficiently.

## Segment 103
If settlement is unreliable or costly, markets fragment.

## Segment 104
For systems to work, money needs to serve all three roles.

## Segment 105
In web3, we need a decentralized money that can do the same.

## Segment 106
That is the design target for stablecoins.

## Segment 107
Ethereum is a strong store of value and a great medium of exchange for on-chain activity.

## Segment 108
But it is not a stable unit of account yet, because its purchasing power still moves around too much.

## Segment 109
If volatility compresses with adoption, that could change.

## Segment 110
If that happens, reliance on stablecoins could decrease.

## Segment 111
But today, it is still too volatile for broad pricing.

## Segment 112
So we treat ETH as a core asset, not a stable unit.

## Segment 113
That is a conversation for another time.

## Segment 114
Next, continue to the stablecoin explainer and the project brief.

## Segment 115
Let us proceed.
