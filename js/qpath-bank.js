"use strict";
/* ================================================================
   Quantum path checkpoints: 10 original questions per stage, written
   for Habitus. Loaded only when a checkpoint opens. Same block format
   as the GRE bank: ## <stage> | <id>, stem, (A)-(E), > answer, ? why.
================================================================ */
self.QPATH_BANK_SRC = String.raw`
## s1 | qp1-01
Which condition must a single-qubit state $\alpha|0\rangle + \beta|1\rangle$ satisfy?
(A) $\alpha + \beta = 1$
(B) $|\alpha|^2 + |\beta|^2 = 1$
(C) $\alpha$ and $\beta$ are real
(D) $|\alpha| = |\beta|$
(E) $\alpha\beta = 0$
> B
? Probabilities are squared magnitudes and must sum to 1. The amplitudes can be complex.

## s1 | qp1-02
What is $\langle 0 | 1 \rangle$ for the computational basis?
(A) 1
(B) $1/\sqrt{2}$
(C) 0
(D) $i$
(E) $-1$
> C
? The computational basis is orthonormal, so different basis states have zero inner product.

## s1 | qp1-03
A matrix $U$ is unitary when
(A) $U = U^T$
(B) $U^\dagger U = I$
(C) $\det U = 0$
(D) all its entries are real
(E) $U^2 = U$
> B
? Unitary means $U^\dagger U = I$, which preserves inner products and therefore probabilities.

## s1 | qp1-04
Measuring $\frac{1}{\sqrt3}|0\rangle + \sqrt{\frac{2}{3}}|1\rangle$ in the computational basis gives $|1\rangle$ with probability
(A) 1/3
(B) 1/2
(C) 2/3
(D) $\sqrt{2/3}$
(E) 1
> C
? Born rule: the probability is $|\sqrt{2/3}|^2 = 2/3$.

## s1 | qp1-05
How many complex amplitudes describe a general state of 4 qubits?
(A) 4
(B) 8
(C) 16
(D) 32
(E) 64
> C
? $n$ qubits have $2^n$ basis states, so 4 qubits need 16 amplitudes.

## s1 | qp1-06
The tensor product $|0\rangle \otimes |1\rangle$ is written as
(A) $|00\rangle$
(B) $|01\rangle$
(C) $|10\rangle$
(D) $|11\rangle$
(E) $|0\rangle + |1\rangle$
> B
? The first factor gives the first label: $|0\rangle\otimes|1\rangle = |01\rangle$.

## s1 | qp1-07
Why is a qubit in $\frac{1}{\sqrt2}(|0\rangle + |1\rangle)$ not just a coin that is 0 or 1 with equal odds?
(A) Its outcomes are not random
(B) Its amplitudes can interfere: applying H gives $|0\rangle$ with certainty
(C) It holds two classical bits at once
(D) It can never be measured
(E) It has no definite energy
> B
? A random bit stays random under any reversible operation, but $H$ maps this state to $|0\rangle$ exactly because the amplitudes interfere.

## s1 | qp1-08
The eigenvalues of a Hermitian operator are always
(A) complex with unit modulus
(B) real
(C) zero
(D) positive
(E) integers
> B
? Hermitian operators have real eigenvalues, which is why they represent measurable quantities.

## s1 | qp1-09
After a measurement of $Z$ on a qubit gives $+1$, the state is
(A) unchanged
(B) $|1\rangle$
(C) $|0\rangle$
(D) $|+\rangle$
(E) the maximally mixed state
> C
? Projective measurement collapses the state onto the eigenvector of the outcome; $+1$ for $Z$ is $|0\rangle$.

## s1 | qp1-10
Two state vectors $|\psi\rangle$ and $e^{i\gamma}|\psi\rangle$ differ by a global phase. Measurement statistics in any basis are
(A) different for every $\gamma$
(B) identical
(C) identical only in the computational basis
(D) identical only when $\gamma = \pi$
(E) undefined
> B
? A global phase cancels in every probability $|\langle\phi|\psi\rangle|^2$, so it has no physical effect.

## s2 | qp2-01
What does $H|0\rangle$ equal?
(A) $|1\rangle$
(B) $\frac{1}{\sqrt2}(|0\rangle + |1\rangle)$
(C) $\frac{1}{\sqrt2}(|0\rangle - |1\rangle)$
(D) $|0\rangle$
(E) $i|1\rangle$
> B
? The Hadamard maps $|0\rangle$ to $|+\rangle$ and $|1\rangle$ to $|-\rangle$.

## s2 | qp2-02
Applying H to qubit 0 and then CNOT (control 0, target 1) to $|00\rangle$ gives
(A) $|00\rangle$
(B) $\frac{1}{\sqrt2}(|00\rangle + |11\rangle)$
(C) $\frac{1}{\sqrt2}(|01\rangle + |10\rangle)$
(D) $\frac{1}{2}(|00\rangle + |01\rangle + |10\rangle + |11\rangle)$
(E) $|11\rangle$
> B
? This is the standard circuit for the Bell state $|\Phi^+\rangle$.

## s2 | qp2-03
Which statement about $\frac{1}{\sqrt2}(|00\rangle + |11\rangle)$ is true?
(A) It can be written as a product of two single-qubit states
(B) Measuring one qubit fixes the result of measuring the other in the same basis
(C) Each qubit alone is in a pure state
(D) It lets you send information faster than light
(E) Its two qubits always give opposite results
> B
? The outcomes are perfectly correlated. Each qubit alone is maximally mixed, and no information travels without a classical message.

## s2 | qp2-04
How many classical bits does quantum teleportation send to move one qubit's state?
(A) 0
(B) 1
(C) 2
(D) 3
(E) Infinitely many
> C
? Alice sends her two measurement results; Bob uses them to pick one of four corrections.

## s2 | qp2-05
In teleportation, if Alice's two measurement bits are $m_1 m_2 = 11$, Bob applies
(A) nothing
(B) $X$ only
(C) $Z$ only
(D) $X$ and then $Z$ (that is, $ZX$)
(E) $H$
> D
? With both bits set, Bob needs both a bit-flip and a phase-flip correction, $Z^{m_1}X^{m_2}$.

## s2 | qp2-06
The no-cloning theorem says that
(A) no unitary can copy an arbitrary unknown quantum state
(B) a known state cannot be prepared twice
(C) classical bits cannot be copied
(D) entangled states cannot be created
(E) measurements cannot be repeated
> A
? Linearity forbids a single device that copies every unknown state; known states can of course be prepared again.

## s2 | qp2-07
What is the matrix of the $S$ gate?
(A) $\begin{pmatrix}1&0\\0&-1\end{pmatrix}$
(B) $\begin{pmatrix}1&0\\0&i\end{pmatrix}$
(C) $\begin{pmatrix}0&1\\1&0\end{pmatrix}$
(D) $\begin{pmatrix}1&0\\0&e^{i\pi/4}\end{pmatrix}$
(E) $\frac{1}{\sqrt2}\begin{pmatrix}1&1\\1&-1\end{pmatrix}$
> B
? $S$ adds a phase of $i$ to $|1\rangle$; $T$ adds $e^{i\pi/4}$, and $S = T^2$.

## s2 | qp2-08
A 3-qubit GHZ state is
(A) $\frac{1}{\sqrt2}(|000\rangle + |111\rangle)$
(B) $\frac{1}{\sqrt3}(|001\rangle + |010\rangle + |100\rangle)$
(C) $|000\rangle$
(D) $\frac{1}{\sqrt8}\sum_x |x\rangle$
(E) $\frac{1}{\sqrt2}(|000\rangle - |011\rangle)$
> A
? GHZ is the equal superposition of all zeros and all ones. The second choice is the W state.

## s2 | qp2-09
On the Bloch sphere, the $X$ gate is a rotation of
(A) $\pi/2$ about $z$
(B) $\pi$ about $x$
(C) $\pi$ about $(x+z)/\sqrt2$
(D) $\pi/4$ about $z$
(E) $\pi$ about $y$
> B
? $X$ is $R_x(\pi)$ up to a global phase; $H$ is the rotation by $\pi$ about $(x+z)/\sqrt2$.

## s2 | qp2-10
Which set of gates is universal for quantum computation (with arbitrary precision)?
(A) $X$ and $Z$
(B) $H$ and $S$
(C) $H$, $T$ and CNOT
(D) CNOT alone
(E) Pauli gates and CNOT
> C
? $H$, $S$ and CNOT generate only the Clifford group, which a classical computer can simulate efficiently. Adding $T$ makes the set universal.

## s3 | qp3-01
How many queries to the oracle does the Deutsch–Jozsa algorithm need to decide whether $f$ is constant or balanced?
(A) 1
(B) 2
(C) $n$
(D) $2^{n-1} + 1$
(E) $2^n$
> A
? One query on a superposition, then Hadamards and a measurement, decides it with certainty.

## s3 | qp3-02
For one marked item among $N$, Grover's algorithm needs about how many iterations?
(A) $\log N$
(B) $\frac{\pi}{4}\sqrt N$
(C) $N/2$
(D) $N$
(E) $N^2$
> B
? Each iteration rotates the state by about $2/\sqrt N$, so about $\frac{\pi}{4}\sqrt N$ steps reach the marked state.

## s3 | qp3-03
With 2 qubits and one marked state, one Grover iteration finds it with probability
(A) 1/4
(B) 1/2
(C) 3/4
(D) 1
(E) 0
> D
? For $N = 4$, $\sin^2(3\theta) = 1$ with $\sin\theta = 1/2$, so one iteration is exact.

## s3 | qp3-04
Running too many Grover iterations
(A) keeps the success probability at its maximum
(B) lowers the success probability again
(C) always gives the marked item
(D) has no effect
(E) breaks the oracle
> B
? The state keeps rotating past the marked state, so the probability oscillates.

## s3 | qp3-05
The quantum Fourier transform on $n$ qubits can be built with about how many gates?
(A) $O(n)$
(B) $O(n^2)$
(C) $O(2^n)$
(D) $O(n 2^n)$
(E) $O(4^n)$
> B
? Hadamards and controlled phase rotations give $O(n^2)$ gates, against $O(n 2^n)$ for the classical FFT on $2^n$ numbers.

## s3 | qp3-06
Phase estimation estimates
(A) the global phase of a state
(B) the eigenvalue phase $\varphi$ in $U|u\rangle = e^{2\pi i\varphi}|u\rangle$
(C) the probability of measuring $|0\rangle$
(D) the number of qubits needed
(E) the period of a classical function directly
> B
? It writes the phase of an eigenvalue of $U$ into a register, using controlled powers of $U$ and an inverse QFT.

## s3 | qp3-07
Shor's algorithm factors $N$ by reducing it to
(A) searching an unsorted list
(B) finding the period of $a^x \bmod N$
(C) solving a linear system
(D) simulating a molecule
(E) sorting numbers
> B
? Period finding (order finding) via phase estimation gives factors with high probability through $\gcd(a^{r/2} \pm 1, N)$.

## s3 | qp3-08
What does the QFT do to the basis state $|j\rangle$ of $n$ qubits ($N = 2^n$)?
(A) Maps it to $|N - j\rangle$
(B) Maps it to $\frac{1}{\sqrt N}\sum_k e^{2\pi i jk/N}|k\rangle$
(C) Maps it to $|j\rangle$ with a random phase
(D) Measures it
(E) Maps it to $|0\rangle$
> B
? It is the discrete Fourier transform of the amplitudes; a basis state becomes a phase ramp.

## s3 | qp3-09
The oracle in Grover's algorithm acts on a marked state $|w\rangle$ by
(A) deleting it
(B) flipping its sign: $|w\rangle \to -|w\rangle$
(C) doubling its amplitude
(D) measuring it
(E) swapping it with $|0\rangle$
> B
? A phase oracle marks the solution with a $-1$; the diffusion step turns that sign into amplitude.

## s3 | qp3-10
Which problem has a proven exponential quantum speed-up over the best known classical algorithm?
(A) Unstructured search
(B) Factoring large integers
(C) Sorting
(D) Adding two numbers
(E) Matrix multiplication of small matrices
> B
? Shor's algorithm factors in polynomial time, while the best known classical algorithms are super-polynomial. Grover's speed-up is quadratic.

## s4 | qp4-01
A qubit in a pure superposition loses its off-diagonal density-matrix terms over time. This is called
(A) relaxation to $|1\rangle$
(B) dephasing
(C) tunnelling
(D) entanglement swapping
(E) teleportation
> B
? Dephasing ($T_2$ processes) destroys coherence between $|0\rangle$ and $|1\rangle$ without changing the populations.

## s4 | qp4-02
The time constant for an excited qubit to decay to $|0\rangle$ is
(A) $T_1$
(B) $T_2$
(C) $T_2^*$
(D) the gate time
(E) the readout time
> A
? $T_1$ is energy relaxation; $T_2 \le 2T_1$ covers loss of phase coherence.

## s4 | qp4-03
The 3-qubit bit-flip code encodes $|0\rangle$ and $|1\rangle$ as
(A) $|000\rangle$ and $|111\rangle$
(B) $|+++\rangle$ and $|---\rangle$
(C) $|001\rangle$ and $|110\rangle$
(D) $|0\rangle$ and $|1\rangle$ with a parity bit
(E) $|010\rangle$ and $|101\rangle$
> A
? Repetition across three qubits lets a majority vote, done by parity checks, fix a single bit-flip.

## s4 | qp4-04
The 3-qubit bit-flip code finds which qubit flipped by measuring
(A) each qubit in the $Z$ basis
(B) the parities $Z_1 Z_2$ and $Z_2 Z_3$
(C) $X_1 X_2 X_3$
(D) the energy of the system
(E) nothing; it corrects blindly
> B
? Stabiliser (parity) measurements reveal the error syndrome without measuring, and so destroying, the encoded state.

## s4 | qp4-05
A phase-flip code protects against $Z$ errors by working in which basis?
(A) $\{|0\rangle, |1\rangle\}$
(B) $\{|+\rangle, |-\rangle\}$
(C) $\{|00\rangle, |11\rangle\}$
(D) The Bell basis
(E) No basis can do it
> B
? In the $\pm$ basis, $Z$ acts like a bit-flip, so the repetition idea works again.

## s4 | qp4-06
What is a stabiliser of the Bell state $\frac{1}{\sqrt2}(|00\rangle + |11\rangle)$?
(A) $X \otimes I$
(B) $Z \otimes Z$
(C) $Z \otimes I$
(D) $Y \otimes I$
(E) $X \otimes Z$
> B
? $Z\otimes Z$ gives $+1$ on both $|00\rangle$ and $|11\rangle$, so it leaves the state unchanged; so does $X\otimes X$.

## s4 | qp4-07
The surface code is attractive mainly because it
(A) needs no extra qubits
(B) tolerates physical error rates near 1% with only nearest-neighbour checks
(C) corrects any number of errors with 3 qubits
(D) works without measurements
(E) removes the need for gates
> B
? It has a high threshold of about 1% and uses only local stabiliser measurements on a 2D grid.

## s4 | qp4-08
Why do we need logical qubits?
(A) Physical qubits are too fast
(B) Long algorithms need error rates far below what physical qubits reach
(C) Logical qubits need fewer physical qubits
(D) To avoid entanglement
(E) Because measurement is impossible otherwise
> B
? Error correction trades many noisy physical qubits for a few logical ones with much lower error rates.

## s4 | qp4-09
A depolarising channel with probability $p$ replaces the state by
(A) $|0\rangle$ with probability $p$
(B) the maximally mixed state $I/2$ with probability $p$
(C) its complex conjugate
(D) a Bell state
(E) nothing; it is unitary
> B
? $\rho \to (1-p)\rho + p\, I/2$ for a qubit: with probability $p$ all information is lost.

## s4 | qp4-10
The threshold theorem says that
(A) quantum computers cannot be built
(B) below a certain physical error rate, arbitrarily long computations are possible with modest overhead
(C) error correction makes errors impossible
(D) only 50 qubits can be used
(E) noise always grows exponentially
> B
? If the error rate per operation is below a threshold, concatenated or topological codes suppress logical errors as much as needed.

## s5 | qp5-01
Superconducting transmon qubits encode information in
(A) the spin of an electron
(B) the lowest two energy levels of an anharmonic oscillator
(C) the polarisation of a photon
(D) the position of an ion in a trap
(E) nuclear spin
> B
? A Josephson junction makes the circuit anharmonic, so its lowest two levels can be addressed alone.

## s5 | qp5-02
Trapped-ion qubits are typically entangled using
(A) shared motional modes of the ion chain
(B) direct wires between ions
(C) superconducting resonators
(D) beam splitters only
(E) magnetic monopoles
> A
? Laser-driven gates couple the ions' internal states through their collective vibration, as in Mølmer–Sørensen gates.

## s5 | qp5-03
Compared with superconducting qubits, trapped ions usually have
(A) faster gates and shorter coherence times
(B) slower gates and longer coherence times
(C) no need for lasers
(D) worse readout fidelity in every case
(E) no connectivity
> B
? Ions keep coherence for seconds or more but gates take microseconds; transmons have nanosecond gates and microsecond coherence.

## s5 | qp5-04
Why do superconducting qubits need dilution refrigerators at about 10 mK?
(A) To make the metal magnetic
(B) To keep thermal energy $k_B T$ far below the qubit energy $\hbar\omega$
(C) To slow the gates down
(D) To freeze the photons
(E) To ionise the atoms
> B
? At around 5 GHz, $\hbar\omega/k_B \approx 0.24$ K, so millikelvin temperatures keep thermal excitation negligible.

## s5 | qp5-05
Photonic qubits are attractive because photons
(A) interact strongly with each other
(B) barely decohere and travel well, though two-photon gates are hard
(C) need no detectors
(D) can be stored for hours easily
(E) are massive
> B
? Photons keep coherence and move through fibres easily; weak photon–photon interaction makes deterministic gates hard.

## s5 | qp5-06
A qubit's "connectivity" describes
(A) its internet bandwidth
(B) which pairs of qubits can do two-qubit gates directly
(C) its coherence time
(D) its readout fidelity
(E) its frequency
> B
? Limited connectivity forces SWAP gates during compilation, which add depth and error.

## s5 | qp5-07
In a noise model for a device, readout error means
(A) a wrong result reported when measuring a qubit
(B) an error during a two-qubit gate
(C) loss of the qubit
(D) a cosmic ray
(E) slow software
> A
? Measuring a qubit in $|1\rangle$ may report 0, and vice versa; it can be partly mitigated by calibration.

## s5 | qp5-08
Spin qubits in silicon store information in
(A) photon number
(B) the spin of an electron or nucleus
(C) the charge of a capacitor only
(D) the motion of ions
(E) superconducting currents
> B
? Electron spins in quantum dots (or donor nuclear spins) form qubits that can use semiconductor manufacturing.

## s5 | qp5-09
Two-qubit gate fidelity of 99.9% means the error per gate is about
(A) 0.1%
(B) 1%
(C) 9.9%
(D) 0.01%
(E) 99.9%
> A
? Fidelity 0.999 corresponds to an infidelity of $10^{-3}$, which is 0.1%.

## s5 | qp5-10
Neutral-atom platforms trap atoms with
(A) optical tweezers and entangle them via Rydberg states
(B) wires and capacitors
(C) magnetic monopoles
(D) superconducting loops
(E) diamond defects
> A
? Arrays of tweezers hold atoms; exciting them to Rydberg states creates strong, switchable interactions.

## s6 | qp6-01
The variational quantum eigensolver (VQE) estimates
(A) the largest eigenvalue of any matrix
(B) the ground-state energy of a Hamiltonian
(C) the period of a function
(D) a marked item in a list
(E) the QFT of a vector
> B
? A parameterised circuit prepares trial states; a classical optimiser minimises the measured energy, which bounds the ground-state energy from above.

## s6 | qp6-02
Why does VQE give an upper bound on the ground-state energy?
(A) Because of the variational principle: $\langle\psi|H|\psi\rangle \ge E_0$
(B) Because of noise
(C) Because measurements always overestimate
(D) Because of the no-cloning theorem
(E) It gives a lower bound
> A
? For any normalised trial state the expectation value of $H$ is at least the lowest eigenvalue.

## s6 | qp6-03
To run VQE for a molecule, the electronic Hamiltonian must first be
(A) diagonalised classically
(B) mapped from fermions to qubits, for example by the Jordan–Wigner transform
(C) converted to a classical bit string
(D) measured directly
(E) ignored
> B
? Fermionic creation and annihilation operators become Pauli strings on qubits (Jordan–Wigner, Bravyi–Kitaev).

## s6 | qp6-04
QAOA is designed mainly for
(A) factoring
(B) combinatorial optimisation problems such as MaxCut
(C) quantum error correction
(D) teleportation
(E) simulating time evolution exactly
> B
? It alternates a problem (cost) Hamiltonian and a mixer, with angles tuned by a classical optimiser.

## s6 | qp6-05
A "barren plateau" in a variational algorithm is
(A) a region where gradients vanish exponentially with the number of qubits
(B) a hardware failure
(C) a perfect solution
(D) a type of qubit
(E) a measurement basis
> A
? Random deep circuits give gradients that shrink exponentially, making optimisation hard; problem-inspired ansätze help.

## s6 | qp6-06
How does DFT relate to quantum simulation on a quantum computer?
(A) They are unrelated
(B) DFT approximates the exchange-correlation energy; quantum algorithms aim to treat strongly correlated electrons more accurately
(C) Quantum computers run DFT faster with no change
(D) DFT is always exact
(E) Quantum computers cannot represent molecules
> B
? DFT works well for weakly correlated systems; strongly correlated materials are where quantum simulation promises gains, often in a DFT-plus-active-space workflow.

## s6 | qp6-07
For $\mathrm{H_2}$ in a minimal basis with a symmetry-reduced mapping, VQE can run on as few as
(A) 1 or 2 qubits
(B) 10 qubits
(C) 50 qubits
(D) 100 qubits
(E) 1000 qubits
> A
? With qubit tapering using symmetries, the minimal-basis $\mathrm{H_2}$ problem reduces to 1 or 2 qubits, which is why it is the standard first VQE.

## s6 | qp6-08
"Quantum advantage" claims should be checked against
(A) nothing, they are proven by definition
(B) the best classical algorithms and hardware, including approximate methods such as tensor networks
(C) only exact diagonalisation
(D) a laptop from 2005
(E) the number of qubits alone
> B
? Several advantage claims were later matched by improved classical simulation; the comparison must be fair and current.

## s6 | qp6-09
Error mitigation (as opposed to error correction)
(A) removes all errors exactly
(B) reduces the bias in measured expectation values without encoding logical qubits, at the cost of more samples
(C) needs a fault-tolerant computer
(D) works only on photons
(E) is the same as the surface code
> B
? Methods like zero-noise extrapolation and probabilistic error cancellation post-process noisy results instead of encoding.

## s6 | qp6-10
Trotterisation approximates $e^{-i(A+B)t}$ by
(A) $e^{-iAt}e^{-iBt}$ in small steps, with error that shrinks as the step size shrinks
(B) $e^{-iAt} + e^{-iBt}$
(C) measuring $A$ and $B$ separately
(D) diagonalising $A + B$ classically
(E) a single Hadamard gate
> A
? Splitting time into $n$ steps of $e^{-iA t/n}e^{-iB t/n}$ gives an error of order $t^2/n$ when $A$ and $B$ do not commute.
`;
