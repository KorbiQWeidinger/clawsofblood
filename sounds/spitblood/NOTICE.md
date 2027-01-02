# Notices

Spitblood is released under the [MIT license](LICENSE), copyright (c) 2027 [Korbi](https://github.com/KorbiQWeidinger). Forks, copies and everything built from it must keep that notice, and the credits below.

It ships no recordings, no dataset and no trained network. The voice is made of rules and formulas. The hearing holds averages measured from open recordings and texts.

## Word list

The word list (`speech/lexicon.blood`) was written for this project and scored during development against the CMU Pronouncing Dictionary. Any entry that matches or follows that dictionary is used under its license:

> Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer. The contents of this file are deemed to be source code.
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
>
> This work was supported in part by funding from the Defense Advanced Research Projects Agency, the Office of Naval Research and the National Science Foundation of the United States of America, and by member companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge the contributions of many volunteers to the expansion and improvement of this dictionary.
>
> THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY "AS IS" AND ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## Averages in `listen/tables.blood`

The file holds statistics: averages and spreads of short pieces of sound, and counts of words that follow each other, rounded to a few bits. No recording and no whole text is in it. They were measured from:

- [LibriSpeech](https://www.openslr.org/12) by Vassil Panayotov, Guoguo Chen, Daniel Povey and Sanjeev Khudanpur, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): sound and words of part of its training recordings.
- The [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): sound and words of part of its training recordings.
- [Mozilla Common Voice](https://commonvoice.mozilla.org) 17, English, [CC0](https://creativecommons.org/publicdomain/zero/1.0/): sound and words of part of its training recordings.
- [SODA](https://huggingface.co/datasets/allenai/soda) by the Allen Institute for AI, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): word order.
- [FineWeb](https://huggingface.co/datasets/HuggingFaceFW/fineweb) by Hugging Face, [ODC-BY 1.0](https://opendatacommons.org/licenses/by/1-0/), made from Common Crawl and also subject to its [terms of use](https://commoncrawl.org/terms-of-use): word order.

Changes: all of it was reduced to the statistics above.

## The page

- `page/borrow.sh` takes the solid modelling and the mouth shapes from [Bloodshot](https://github.com/anomalyco/bloodshot), MIT license, copyright (c) 2026 Anomaly, while the page is built. None of its files are copied into this repository; its license is published next to the page.
- `page/web/geist.woff2` is the typeface [Geist](https://github.com/vercel/geist-font) by Vercel, under the SIL Open Font License 1.1, included as [`page/web/LICENSE-GEIST.txt`](page/web/LICENSE-GEIST.txt).

## Blood

The WebAssembly files and the programs contain parts of the runtime and standard library of [Blood](https://github.com/anomalyco/blood), under the MIT license:

> Copyright (c) 2026 Anomaly
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

Parts of those come from others, as listed in Blood's [third-party notices](https://github.com/anomalyco/blood/blob/main/THIRD-PARTY-NOTICES.md). The ones that can end up in a build of Spitblood are:

- musl, copyright (c) 2005-2020 Rich Felker, et al., and Żmij, copyright (c) 2025 Victor Zverovich, both under the MIT license above.
- Dragonbox by Junekey Jeon, under the Apache License 2.0 with LLVM Exceptions or the Boost Software License 1.0.
- Unicode data, copyright (c) 1991-2026 Unicode, Inc., under the [Unicode License V3](https://www.unicode.org/license.txt).
- FDLIBM:

> Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
>
> Developed at SunPro, a Sun Microsystems, Inc. business. Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice is preserved.
