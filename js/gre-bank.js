"use strict";
/* ================================================================
   Physics GRE starter bank (original questions written for Habitus,
   not copied from ETS). Loaded only when the GRE trainer opens.
   Format, one question per block:
     ## <area> | <id>
     stem lines (maths in $...$, KaTeX)
     (A) ... (E)   the five choices
     > <letter>    the correct choice
     ? explanation
   Areas: cm em ow th qm at sr lab sp (the nine ETS content areas).
================================================================ */
self.GRE_BANK_SRC = String.raw`
## cm | b-cm-01
A projectile launched at $20^\circ$ above the horizontal lands a distance $R$ away on level ground. At what other launch angle, with the same speed, does it land at the same distance? Neglect air resistance.
(A) $40^\circ$
(B) $45^\circ$
(C) $60^\circ$
(D) $70^\circ$
(E) $80^\circ$
> D
? The range is $R = v_0^2 \sin 2\theta / g$. Since $\sin 40^\circ = \sin 140^\circ$, the other angle is $70^\circ$: complementary angles give the same range.

## cm | b-cm-02
A simple pendulum has period $T$ on Earth. What is its period on a planet where the gravitational acceleration is $g/4$?
(A) $T/4$
(B) $T/2$
(C) $T$
(D) $2T$
(E) $4T$
> D
? $T = 2\pi\sqrt{L/g}$, so dividing $g$ by 4 multiplies the period by $\sqrt{4} = 2$.

## cm | b-cm-03
A uniform solid sphere rolls without slipping down an incline of angle $\theta$. What is the acceleration of its center?
(A) $g\sin\theta$
(B) $\tfrac{2}{3} g\sin\theta$
(C) $\tfrac{5}{7} g\sin\theta$
(D) $\tfrac{1}{2} g\sin\theta$
(E) $\tfrac{2}{5} g\sin\theta$
> C
? For rolling, $a = g\sin\theta / (1 + I/MR^2)$. A solid sphere has $I = \tfrac{2}{5}MR^2$, so $a = \tfrac{5}{7} g\sin\theta$.

## cm | b-cm-04
A uniform thin rod of mass $M$ and length $L$ is pivoted at one end and released from rest in a horizontal position. What is its angular acceleration at the moment of release?
(A) $g/L$
(B) $3g/(2L)$
(C) $2g/(3L)$
(D) $3g/L$
(E) $g/(2L)$
> B
? Gravity acts at the center: $\tau = MgL/2$. About the end, $I = ML^2/3$, so $\alpha = \tau / I = 3g/(2L)$.

## cm | b-cm-05
Two satellites circle the same planet. The orbital radius of the second is 4 times that of the first. What is the ratio of the second period to the first?
(A) 2
(B) 4
(C) 8
(D) 16
(E) 64
> C
? Kepler's third law: $T^2 \propto r^3$, so $T_2/T_1 = 4^{3/2} = 8$.

## cm | b-cm-06
A satellite in a circular orbit just above a planet's surface moves at speed $v$. What is the escape speed from the surface?
(A) $v/\sqrt{2}$
(B) $v$
(C) $\sqrt{2}\,v$
(D) $2v$
(E) $4v$
> C
? Circular orbit: $v = \sqrt{GM/R}$. Escape: $v_{esc} = \sqrt{2GM/R} = \sqrt{2}\,v$.

## cm | b-cm-07
A particle has Lagrangian $L = \tfrac{1}{2}m(\dot r^2 + r^2\dot\theta^2) - V(r)$. Which quantity is conserved because $\theta$ does not appear in $L$?
(A) $m\dot r$
(B) $mr^2\dot\theta$
(C) $mr\dot\theta$
(D) $\tfrac{1}{2}mr^2\dot\theta^2$
(E) $m\ddot r$
> B
? A cyclic coordinate has a conserved conjugate momentum: $p_\theta = \partial L/\partial\dot\theta = mr^2\dot\theta$, the angular momentum.

## cm | b-cm-08
A ball of mass $m$ moving at speed $v$ collides head-on and elastically with a ball of mass $3m$ at rest. What is the velocity of the first ball afterwards?
(A) $-v$
(B) $-v/2$
(C) 0
(D) $v/2$
(E) $v/4$
> B
? For a 1D elastic collision with the target at rest, $v_1' = \frac{m_1 - m_2}{m_1 + m_2} v = \frac{m - 3m}{4m} v = -v/2$. It bounces back.

## cm | b-cm-09
The oscillator $m\ddot x + b\dot x + kx = 0$ is critically damped when
(A) $b = \sqrt{mk}$
(B) $b = 2\sqrt{mk}$
(C) $b = 4mk$
(D) $b = mk$
(E) $b = \sqrt{k/m}$
> B
? The characteristic equation $mr^2 + br + k = 0$ has a double root when $b^2 = 4mk$, i.e. $b = 2\sqrt{mk}$.

## cm | b-cm-10
Two masses $m$ and $2m$ on a frictionless track are joined by a spring of constant $k$. What is the angular frequency of their oscillation?
(A) $\sqrt{k/m}$
(B) $\sqrt{3k/(2m)}$
(C) $\sqrt{2k/(3m)}$
(D) $\sqrt{k/(3m)}$
(E) $\sqrt{3k/m}$
> B
? Use the reduced mass $\mu = \frac{m \cdot 2m}{3m} = \tfrac{2}{3}m$, so $\omega = \sqrt{k/\mu} = \sqrt{3k/(2m)}$.

## cm | b-cm-11
A 60 kg person stands at one end of a 3.0 m long, 30 kg boat at rest on still water. The person walks to the other end. How far does the boat move? Ignore water resistance.
(A) 0.5 m
(B) 1.0 m
(C) 1.5 m
(D) 2.0 m
(E) 3.0 m
> D
? The center of mass stays put: $60(3 - x) = 30x$, so $x = 2.0$ m, opposite to the walk.

## cm | b-cm-12
A small mass on a string moves in a vertical circle of radius $R$. What is the smallest speed at the top for which the string stays taut?
(A) 0
(B) $\sqrt{gR/2}$
(C) $\sqrt{gR}$
(D) $\sqrt{2gR}$
(E) $\sqrt{5gR}$
> C
? At the top, tension plus gravity provides the centripetal force. With zero tension, $mg = mv^2/R$, so $v = \sqrt{gR}$.

## cm | b-cm-13
A block slides on a level floor with initial speed $v$. The coefficient of kinetic friction is $\mu$. How far does it go before stopping?
(A) $v^2/(\mu g)$
(B) $v^2/(2\mu g)$
(C) $2v^2/(\mu g)$
(D) $v/(2\mu g)$
(E) $\mu v^2/(2g)$
> B
? Friction does work $\mu m g d = \tfrac{1}{2}mv^2$, so $d = v^2/(2\mu g)$.

## cm | b-cm-14
A particle of mass $m$ moves in the potential $V(x) = -V_0 \cos(x/a)$. What is the angular frequency of small oscillations about $x = 0$?
(A) $\frac{1}{a}\sqrt{V_0/m}$
(B) $\frac{1}{a}\sqrt{2V_0/m}$
(C) $a\sqrt{V_0/m}$
(D) $\frac{1}{a}\sqrt{V_0/(2m)}$
(E) $V_0/(ma)$
> A
? Expand: $V \approx -V_0 + \frac{V_0}{2a^2}x^2$, so $k_{eff} = V''(0) = V_0/a^2$ and $\omega = \sqrt{k_{eff}/m} = \frac{1}{a}\sqrt{V_0/m}$.

## cm | b-cm-15
A coin sits on a turntable at distance $r$ from the axis. The coefficient of static friction is $\mu$. What is the largest angular speed at which the coin does not slide?
(A) $\mu g/r$
(B) $\sqrt{\mu g/r}$
(C) $\sqrt{\mu r/g}$
(D) $\sqrt{g/(\mu r)}$
(E) $\mu\sqrt{g/r}$
> B
? Friction supplies the centripetal force: $m\omega^2 r \le \mu m g$, so $\omega_{max} = \sqrt{\mu g / r}$.

## cm | b-cm-16
A spinning skater pulls in her arms, halving her moment of inertia. Her rotational kinetic energy changes from $K$ to
(A) $K/2$
(B) $K$
(C) $\sqrt{2}K$
(D) $2K$
(E) $4K$
> D
? Angular momentum $L$ is conserved and $K = L^2/(2I)$. Halving $I$ doubles $K$; the extra energy comes from the work her arms do.

## em | b-em-01
An insulating sphere of radius $R$ carries total charge $Q$ spread uniformly through its volume. What is the field magnitude at distance $r < R$ from the center? ($k = 1/4\pi\epsilon_0$)
(A) 0
(B) $kQ/r^2$
(C) $kQr/R^3$
(D) $kQ/R^2$
(E) $kQR/r^3$
> C
? A Gaussian sphere of radius $r$ encloses $Q r^3/R^3$, so $E = k(Qr^3/R^3)/r^2 = kQr/R^3$.

## em | b-em-02
A parallel-plate capacitor is charged and then disconnected from the battery. A slab of dielectric constant $\kappa$ is slid in to fill the gap. The stored energy changes from $U$ to
(A) $\kappa U$
(B) $\kappa^2 U$
(C) $U$
(D) $U/\kappa$
(E) $U/\kappa^2$
> D
? With the battery removed, $Q$ is fixed and $C$ becomes $\kappa C$. Since $U = Q^2/(2C)$, the energy falls to $U/\kappa$.

## em | b-em-03
A charged capacitor $C$ discharges through two identical resistors $R$ connected in parallel. What is the time constant?
(A) $RC/4$
(B) $RC/2$
(C) $RC$
(D) $2RC$
(E) $4RC$
> B
? Two equal resistors in parallel give $R/2$, so $\tau = (R/2)C = RC/2$.

## em | b-em-04
What is the magnetic field at the center of a circular loop of radius $R$ carrying current $I$?
(A) $\mu_0 I/(2\pi R)$
(B) $\mu_0 I/(2R)$
(C) $\mu_0 I/(4R)$
(D) $\mu_0 I R/2$
(E) $\mu_0 I/R$
> B
? Biot–Savart: every element is at distance $R$ and perpendicular to the radius, giving $B = \mu_0 I/(2R)$. Do not confuse it with a long straight wire, $\mu_0 I/(2\pi r)$.

## em | b-em-05
Two long parallel wires carry currents. If both currents double and the separation also doubles, the force per unit length between them
(A) stays the same
(B) doubles
(C) quadruples
(D) increases 8 times
(E) halves
> B
? $F/L = \mu_0 I_1 I_2/(2\pi d)$: the currents give $\times 4$, the distance gives $\times \tfrac{1}{2}$, so the force doubles.

## em | b-em-06
A coil of $N$ turns and area $A$ rotates at angular speed $\omega$ in a uniform field $B$, about an axis perpendicular to $B$. What is the peak emf?
(A) $BA\omega$
(B) $NBA\omega$
(C) $NBA/\omega$
(D) $NBA\omega^2$
(E) $NB\omega/A$
> B
? Flux $\Phi = NBA\cos\omega t$, so $\mathcal{E} = -d\Phi/dt = NBA\omega\sin\omega t$, with peak $NBA\omega$.

## em | b-em-07
A strong magnet is dropped down a vertical copper pipe. Compared with free fall, it
(A) falls faster, because copper is attracted to magnets
(B) falls at the same rate, because copper is not ferromagnetic
(C) falls more slowly, because induced currents in the pipe oppose the change in flux
(D) stops and floats, because of a superconducting effect
(E) falls more slowly, because of air drag only
> C
? The moving magnet changes the flux through rings of the pipe, inducing eddy currents. By Lenz's law their fields oppose the motion, producing a drag force.

## em | b-em-08
In an LC circuit, the capacitance is increased by a factor of 4. The resonant frequency
(A) increases 4 times
(B) doubles
(C) stays the same
(D) halves
(E) falls to one quarter
> D
? $\omega_0 = 1/\sqrt{LC}$, so multiplying $C$ by 4 divides the frequency by 2.

## em | b-em-09
Far from an electric dipole, the electric field magnitude falls off with distance as
(A) $1/r$
(B) $1/r^2$
(C) $1/r^3$
(D) $1/r^4$
(E) $e^{-r}$
> C
? The dipole potential goes as $p\cos\theta/r^2$; one more derivative gives a field proportional to $1/r^3$.

## em | b-em-10
A proton circles in a uniform magnetic field. If its speed doubles (non-relativistic), its orbital period
(A) falls to one quarter
(B) halves
(C) stays the same
(D) doubles
(E) quadruples
> C
? The radius $r = mv/(qB)$ doubles, but so does the speed. The period $T = 2\pi m/(qB)$ does not depend on speed (cyclotron frequency).

## em | b-em-11
A plane electromagnetic wave in vacuum has electric field amplitude 300 V/m. What is its magnetic field amplitude?
(A) $1\times10^{-6}$ T
(B) $1\times10^{-8}$ T
(C) $9\times10^{10}$ T
(D) $3\times10^{-6}$ T
(E) $1\times10^{-3}$ T
> A
? In vacuum $B_0 = E_0/c = 300/(3\times10^8) = 1\times10^{-6}$ T.

## em | b-em-12
A point charge $q$ is a distance $d$ from a grounded, infinite conducting plane. The force on the charge is ($k = 1/4\pi\epsilon_0$)
(A) $kq^2/d^2$, repulsive
(B) $kq^2/(4d^2)$, attractive
(C) $kq^2/(2d^2)$, attractive
(D) $kq^2/(4d^2)$, repulsive
(E) zero
> B
? The plane acts like an image charge $-q$ at distance $d$ behind it, $2d$ from the real charge: $F = kq^2/(2d)^2$, attractive.

## em | b-em-13
The current in an inductor is tripled. The energy stored in its magnetic field becomes
(A) 3 times larger
(B) 6 times larger
(C) 9 times larger
(D) 27 times larger
(E) one third as large
> C
? $U = \tfrac{1}{2}LI^2$, so tripling $I$ multiplies $U$ by 9.

## em | b-em-14
Two identical resistors $R$ in parallel are connected in series with a third identical resistor. What is the equivalent resistance?
(A) $R/3$
(B) $2R/3$
(C) $R$
(D) $3R/2$
(E) $3R$
> D
? The parallel pair gives $R/2$; adding $R$ in series gives $3R/2$.

## em | b-em-15
Which of Maxwell's equations states that there are no magnetic monopoles?
(A) $\nabla\cdot\mathbf{E} = \rho/\epsilon_0$
(B) $\nabla\cdot\mathbf{B} = 0$
(C) $\nabla\times\mathbf{E} = -\partial\mathbf{B}/\partial t$
(D) $\nabla\times\mathbf{B} = \mu_0\mathbf{J} + \mu_0\epsilon_0\,\partial\mathbf{E}/\partial t$
(E) None of these equations
> B
? Zero divergence of $\mathbf{B}$ means field lines never start or end: there is no magnetic charge.

## ow | b-ow-01
An object is 15 cm in front of a converging lens of focal length 10 cm. The image is
(A) 6 cm from the lens, virtual
(B) 30 cm from the lens, real and inverted
(C) 30 cm from the lens, virtual and upright
(D) 15 cm from the lens, real
(E) 60 cm from the lens, real
> B
? $1/d_i = 1/10 - 1/15 = 1/30$, so $d_i = +30$ cm: real, on the far side, inverted, magnification $-2$.

## ow | b-ow-02
In a double-slit experiment the slit separation is halved and the wavelength is doubled. The fringe spacing on the screen is multiplied by
(A) 1/4
(B) 1/2
(C) 1
(D) 2
(E) 4
> E
? Fringe spacing is $\Delta y = \lambda L/d$: doubling $\lambda$ and halving $d$ multiplies it by 4.

## ow | b-ow-03
Light of wavelength $\lambda$ passes through a single slit of width $2\lambda$. At what angle is the first diffraction minimum?
(A) $15^\circ$
(B) $30^\circ$
(C) $45^\circ$
(D) $60^\circ$
(E) $90^\circ$
> B
? First minimum: $a\sin\theta = \lambda$, so $\sin\theta = 1/2$ and $\theta = 30^\circ$.

## ow | b-ow-04
A soap film of index $n$ is surrounded by air. What is the minimum thickness that gives strong (constructive) reflection at vacuum wavelength $\lambda$?
(A) $\lambda/(4n)$
(B) $\lambda/(2n)$
(C) $\lambda/n$
(D) $\lambda/4$
(E) $\lambda/2$
> A
? Only the front surface reflection gets a half-wave phase shift, so constructive reflection needs $2nt = \lambda/2$, i.e. $t = \lambda/(4n)$.

## ow | b-ow-05
Light in air strikes glass of index $\sqrt{3}$. At what angle of incidence is the reflected light completely polarized?
(A) $30^\circ$
(B) $45^\circ$
(C) $60^\circ$
(D) $\arcsin(1/\sqrt{3})$
(E) $90^\circ$
> C
? Brewster's angle: $\tan\theta_B = n_2/n_1 = \sqrt{3}$, so $\theta_B = 60^\circ$.

## ow | b-ow-06
A sound source of frequency $f$ moves toward a stationary listener at one tenth of the speed of sound. The listener hears
(A) $9f/10$
(B) $10f/11$
(C) $f$
(D) $11f/10$
(E) $10f/9$
> E
? For a moving source, $f' = f\,v/(v - v_s) = f/(1 - 0.1) = 10f/9$.

## ow | b-ow-07
The tension in a string fixed at both ends is quadrupled. Its fundamental frequency
(A) halves
(B) stays the same
(C) increases by $\sqrt{2}$
(D) doubles
(E) quadruples
> D
? Wave speed $v = \sqrt{T/\mu}$ doubles and the wavelength $2L$ is unchanged, so $f = v/(2L)$ doubles.

## ow | b-ow-08
A telescope's aperture diameter is doubled. Its smallest resolvable angle
(A) becomes 4 times larger
(B) doubles
(C) is unchanged
(D) halves
(E) falls to one quarter
> D
? Rayleigh criterion: $\theta_{min} \approx 1.22\,\lambda/D$, so doubling $D$ halves the angle.

## ow | b-ow-09
Unpolarized light of intensity $I_0$ passes through two ideal polarizers whose axes are $60^\circ$ apart. The transmitted intensity is
(A) $I_0/2$
(B) $I_0/4$
(C) $I_0/8$
(D) $3I_0/8$
(E) 0
> C
? The first polarizer passes $I_0/2$. Malus's law at the second: $\tfrac{1}{2}I_0\cos^2 60^\circ = I_0/8$.

## th | b-th-01
What is the highest possible efficiency of a heat engine working between reservoirs at 600 K and 300 K?
(A) 25%
(B) 33%
(C) 50%
(D) 67%
(E) 100%
> C
? Carnot efficiency: $1 - T_c/T_h = 1 - 300/600 = 50\%$.

## th | b-th-02
A monatomic ideal gas at temperature $T$ is compressed adiabatically and reversibly to one eighth of its volume. Its final temperature is
(A) $2T$
(B) $4T$
(C) $8T$
(D) $32T$
(E) $T$
> B
? Adiabatic: $TV^{\gamma - 1}$ is constant with $\gamma = 5/3$. So $T_f = T \cdot 8^{2/3} = 4T$.

## th | b-th-03
What is the molar heat capacity at constant volume of a diatomic ideal gas at room temperature?
(A) $\tfrac{3}{2}R$
(B) $\tfrac{5}{2}R$
(C) $\tfrac{7}{2}R$
(D) $3R$
(E) $R$
> B
? Three translational and two rotational degrees of freedom are active (vibration is frozen out): $C_V = \tfrac{5}{2}R$.

## th | b-th-04
$n$ moles of an ideal gas expand freely into a vacuum, doubling their volume in an insulated container. The change in entropy of the gas is
(A) 0
(B) $nR\ln 2$
(C) $-nR\ln 2$
(D) $nR$
(E) $\tfrac{3}{2}nR\ln 2$
> B
? Free expansion keeps $T$ fixed but is irreversible. Entropy is a state function, so use a reversible isothermal path: $\Delta S = nR\ln(V_2/V_1) = nR\ln 2$.

## th | b-th-05
A system has two states, with energies 0 and $\epsilon$. As the temperature becomes very large, the fraction of systems in the upper state approaches
(A) 0
(B) $1/e$
(C) 1/2
(D) 1
(E) a value that depends on $\epsilon$
> C
? The upper fraction is $1/(1 + e^{\epsilon/kT})$, which tends to $1/2$ as $T \to \infty$: both states become equally likely.

## th | b-th-06
The absolute temperature of an ideal gas is quadrupled. The rms speed of its molecules
(A) halves
(B) stays the same
(C) increases by $\sqrt{2}$
(D) doubles
(E) quadruples
> D
? $v_{rms} = \sqrt{3kT/m}$ grows as $\sqrt{T}$, so it doubles.

## th | b-th-07
$n$ moles of ideal gas expand reversibly and isothermally at temperature $T$ to twice their volume. The work done by the gas is
(A) 0
(B) $nRT$
(C) $nRT\ln 2$
(D) $2nRT$
(E) $\tfrac{3}{2}nRT$
> C
? $W = \int p\,dV = nRT\int dV/V = nRT\ln(V_2/V_1) = nRT\ln 2$.

## th | b-th-08
Over one complete cycle of a heat engine, the change in the working substance's internal energy is
(A) equal to the net work done
(B) equal to the heat absorbed
(C) zero
(D) equal to the heat rejected
(E) always negative
> C
? Internal energy is a state function. After a full cycle the substance is back in its starting state, so $\Delta U = 0$ and the net heat equals the net work.

## th | b-th-09
For a system in equilibrium with partition function $Z(\beta)$, where $\beta = 1/kT$, the mean energy is
(A) $\partial \ln Z/\partial\beta$
(B) $-\partial \ln Z/\partial\beta$
(C) $kT\ln Z$
(D) $-kT\ln Z$
(E) $Z/\beta$
> B
? $\langle E\rangle = \sum E_i e^{-\beta E_i}/Z = -\partial\ln Z/\partial\beta$. Note that $-kT\ln Z$ is the free energy, not the mean energy.

## th | b-th-10
For fermions at temperature $T > 0$, the mean occupation of a single-particle state whose energy equals the chemical potential is
(A) 0
(B) 1/2
(C) 1
(D) $1/e$
(E) a value that depends on $T$
> B
? Fermi–Dirac: $\bar n = 1/(e^{(E - \mu)/kT} + 1)$. At $E = \mu$ this is $1/2$ at any temperature.

## qm | b-qm-01
For a particle in a one-dimensional infinite square well, what is the ratio of the third energy level to the first?
(A) 3
(B) 4
(C) 6
(D) 9
(E) 27
> D
? $E_n = n^2\pi^2\hbar^2/(2mL^2)$, so $E_3/E_1 = 9$.

## qm | b-qm-02
The width of an infinite square well is doubled. Its ground-state energy
(A) increases 4 times
(B) doubles
(C) stays the same
(D) halves
(E) falls to one quarter
> E
? $E_1 \propto 1/L^2$, so doubling $L$ divides the energy by 4.

## qm | b-qm-03
What is the energy of the first excited state of a one-dimensional quantum harmonic oscillator of angular frequency $\omega$?
(A) $\hbar\omega/2$
(B) $\hbar\omega$
(C) $3\hbar\omega/2$
(D) $2\hbar\omega$
(E) $5\hbar\omega/2$
> C
? $E_n = (n + \tfrac{1}{2})\hbar\omega$; the first excited state has $n = 1$, so $E = \tfrac{3}{2}\hbar\omega$.

## qm | b-qm-04
The commutator $[\hat x, \hat p]$ equals
(A) 0
(B) $\hbar$
(C) $i\hbar$
(D) $-i\hbar$
(E) $\hbar/2$
> C
? With $\hat p = -i\hbar\,d/dx$, acting on any $f$: $[\hat x, \hat p]f = i\hbar f$.

## qm | b-qm-05
An electron's position uncertainty $\Delta x$ is halved. The minimum possible momentum uncertainty
(A) halves
(B) stays the same
(C) doubles
(D) quadruples
(E) increases by $\sqrt{2}$
> C
? $\Delta x\,\Delta p \ge \hbar/2$, so the lower bound on $\Delta p$ is inversely proportional to $\Delta x$.

## qm | b-qm-06
A spin-1/2 particle is in the state $\frac{1}{2}|\uparrow\rangle + \frac{\sqrt{3}}{2}|\downarrow\rangle$. What is the probability that a measurement of $S_z$ gives $+\hbar/2$?
(A) 1/4
(B) 1/2
(C) 3/4
(D) $\sqrt{3}/2$
(E) $1/\sqrt{2}$
> A
? The probability is the squared amplitude: $|1/2|^2 = 1/4$.

## qm | b-qm-07
A particle in an infinite square well is in the state $(\phi_1 + \phi_2)/\sqrt{2}$, where $\phi_n$ has energy $E_n$. What is the expectation value of the energy?
(A) $E_1$
(B) $\tfrac{3}{2}E_1$
(C) $2E_1$
(D) $\tfrac{5}{2}E_1$
(E) $4E_1$
> D
? $\langle E\rangle = \tfrac{1}{2}E_1 + \tfrac{1}{2}E_2$ and $E_2 = 4E_1$, so $\langle E\rangle = \tfrac{5}{2}E_1$.

## qm | b-qm-08
For orbital angular momentum quantum number $\ell = 2$, how many distinct values can $L_z$ take?
(A) 2
(B) 3
(C) 4
(D) 5
(E) 6
> D
? $m_\ell$ runs from $-\ell$ to $+\ell$: $-2, -1, 0, 1, 2$, giving $L_z = m_\ell\hbar$ with 5 values.

## qm | b-qm-09
A particle tunnels through a wide rectangular barrier with transmission probability $T \ll 1$. If the barrier width is doubled, the transmission becomes approximately
(A) $T/2$
(B) $T/4$
(C) $T^2$
(D) $\sqrt{T}$
(E) $2T$
> C
? For a wide barrier $T \approx e^{-2\kappa a}$. Doubling $a$ squares the exponential factor.

## qm | b-qm-10
Which property of an operator guarantees that its eigenvalues, the possible measured values, are real?
(A) It is unitary
(B) It is Hermitian
(C) It is linear
(D) It commutes with the Hamiltonian
(E) It is invertible
> B
? Hermitian operators have real eigenvalues and orthogonal eigenvectors, which is why observables are represented by them.

## qm | b-qm-11
A particle is in a stationary state $\Psi(x,t) = \psi(x)e^{-iEt/\hbar}$. Which quantity does not change in time?
(A) $\Psi(x,t)$
(B) $\mathrm{Re}\,\Psi(x,t)$
(C) $|\Psi(x,t)|^2$
(D) the phase of $\Psi$
(E) none of these
> C
? The time dependence is a pure phase, which cancels in $|\Psi|^2 = |\psi(x)|^2$.

## at | b-at-01
An electron in hydrogen drops from $n = 2$ to $n = 1$. The emitted photon's energy is
(A) 3.4 eV
(B) 10.2 eV
(C) 12.1 eV
(D) 13.6 eV
(E) 6.8 eV
> B
? $E_n = -13.6/n^2$ eV. The difference is $13.6(1 - 1/4) = 10.2$ eV.

## at | b-at-02
The Balmer series in hydrogen consists of transitions that end on the level
(A) $n = 1$
(B) $n = 2$
(C) $n = 3$
(D) $n = 4$
(E) $n = \infty$
> B
? Balmer lines end on $n = 2$ (mostly visible); Lyman ends on $n = 1$ (ultraviolet), Paschen on $n = 3$ (infrared).

## at | b-at-03
What is the ground-state energy of singly ionized helium, He$^+$?
(A) $-13.6$ eV
(B) $-27.2$ eV
(C) $-54.4$ eV
(D) $-108.8$ eV
(E) $-6.8$ eV
> C
? Hydrogen-like energies scale as $Z^2$: $-13.6 \times 4 = -54.4$ eV.

## at | b-at-04
Photons of energy 5.0 eV strike a metal with work function 3.0 eV. The stopping potential is
(A) 2.0 V
(B) 3.0 V
(C) 5.0 V
(D) 8.0 V
(E) 1.5 V
> A
? $K_{max} = hf - \phi = 2.0$ eV, so a 2.0 V potential stops the fastest electrons.

## at | b-at-05
A photon scatters off a free electron at rest and is deflected by $90^\circ$. The increase in its wavelength is ($m$ is the electron mass)
(A) 0
(B) $h/(2mc)$
(C) $h/(mc)$
(D) $2h/(mc)$
(E) $h/(mc^2)$
> C
? Compton: $\Delta\lambda = \frac{h}{mc}(1 - \cos\theta)$. At $90^\circ$ the cosine is 0.

## at | b-at-06
The absolute temperature of a blackbody doubles. The total power it radiates
(A) doubles
(B) increases 4 times
(C) increases 8 times
(D) increases 16 times
(E) increases 32 times
> D
? Stefan–Boltzmann: $P \propto T^4$, and $2^4 = 16$.

## at | b-at-07
Which transition is allowed for electric-dipole radiation in hydrogen?
(A) $2s \to 1s$
(B) $3d \to 1s$
(C) $2p \to 1s$
(D) $3s \to 2s$
(E) $4f \to 2s$
> C
? The dipole selection rule is $\Delta\ell = \pm 1$. Only $2p \to 1s$ changes $\ell$ by one.

## at | b-at-08
Ignoring spin (normal Zeeman effect), into how many levels does a state with $\ell = 2$ split in a weak magnetic field?
(A) 1
(B) 2
(C) 3
(D) 5
(E) 7
> D
? The energy shift is $\mu_B B m_\ell$, and $m_\ell$ takes $2\ell + 1 = 5$ values.

## at | b-at-09
What is the largest number of electrons the $n = 3$ shell can hold?
(A) 8
(B) 9
(C) 10
(D) 18
(E) 32
> D
? A shell holds $2n^2$ electrons: $\ell = 0, 1, 2$ give $2 + 6 + 10 = 18$.

## at | b-at-10
The accelerating voltage for an electron beam is quadrupled (non-relativistic). The electrons' de Broglie wavelength
(A) quadruples
(B) doubles
(C) stays the same
(D) halves
(E) falls to one quarter
> D
? $p = \sqrt{2meV}$ doubles, so $\lambda = h/p$ halves.

## sr | b-sr-01
A particle with proper lifetime $\tau$ moves at $0.6c$ through the lab. Its lifetime measured in the lab is
(A) $0.6\tau$
(B) $0.8\tau$
(C) $\tau$
(D) $1.25\tau$
(E) $1.67\tau$
> D
? $\gamma = 1/\sqrt{1 - 0.36} = 1.25$, and moving clocks run slow: lab lifetime $= \gamma\tau$.

## sr | b-sr-02
A rod of proper length $L_0$ moves along its length at $0.8c$. Its length in the lab is
(A) $0.36L_0$
(B) $0.6L_0$
(C) $0.8L_0$
(D) $1.25L_0$
(E) $1.67L_0$
> B
? $\gamma = 5/3$ at $0.8c$, so $L = L_0/\gamma = 0.6L_0$.

## sr | b-sr-03
A spaceship moving at $0.5c$ relative to Earth fires a probe forward at $0.5c$ relative to the ship. The probe's speed relative to Earth is
(A) $0.5c$
(B) $0.75c$
(C) $0.8c$
(D) $0.9c$
(E) $c$
> C
? Relativistic addition: $(u + v)/(1 + uv/c^2) = c/(1 + 0.25) = 0.8c$.

## sr | b-sr-04
A particle's total energy is twice its rest energy. Its speed is about
(A) $0.50c$
(B) $0.71c$
(C) $0.87c$
(D) $0.94c$
(E) $0.99c$
> C
? $\gamma = 2$ gives $v = c\sqrt{1 - 1/4} = (\sqrt{3}/2)c \approx 0.87c$.

## sr | b-sr-05
A particle has total energy 5 GeV and momentum 4 GeV/$c$. Its rest energy is
(A) 1 GeV
(B) 3 GeV
(C) 4 GeV
(D) 5 GeV
(E) 9 GeV
> B
? $E^2 = (pc)^2 + (mc^2)^2$, so $mc^2 = \sqrt{25 - 16} = 3$ GeV.

## sr | b-sr-06
Two events happen at the same time but at different places in frame S. In a frame moving relative to S along the line joining them, the events are
(A) always simultaneous
(B) not simultaneous
(C) simultaneous only if the relative speed is below $c/2$
(D) at the same place
(E) separated by a time interval equal to their distance divided by $c$
> B
? Lorentz: $\Delta t' = \gamma(\Delta t - v\Delta x/c^2) = -\gamma v\Delta x/c^2 \neq 0$ when $\Delta x \neq 0$. Simultaneity is relative.

## sr | b-sr-07
A source emitting light of frequency $f$ approaches an observer at $0.6c$. The observed frequency is
(A) $0.5f$
(B) $1.25f$
(C) $1.6f$
(D) $2f$
(E) $4f$
> D
? Relativistic Doppler for approach: $f' = f\sqrt{(1 + \beta)/(1 - \beta)} = f\sqrt{1.6/0.4} = 2f$.

## lab | b-lab-01
The radius of a disk is measured with a 2% uncertainty. The uncertainty in the area calculated from it is
(A) 1%
(B) 2%
(C) 4%
(D) 8%
(E) $2\sqrt{2}$%
> C
? For $A = \pi r^2$, fractional uncertainties multiply by the power: $2 \times 2\% = 4\%$.

## lab | b-lab-02
A radioactive sample is counted for a fixed time. How many counts are needed for a fractional statistical uncertainty of 1%?
(A) 100
(B) 1 000
(C) 10 000
(D) 100 000
(E) 1 000 000
> C
? Poisson counting: $\sigma = \sqrt{N}$, so $\sigma/N = 1/\sqrt{N} = 0.01$ gives $N = 10^4$.

## lab | b-lab-03
To halve the standard error of the mean of repeated independent measurements, the number of measurements must be multiplied by
(A) 2
(B) 4
(C) 8
(D) 16
(E) $\sqrt{2}$
> B
? The standard error goes as $\sigma/\sqrt{N}$, so halving it needs 4 times as many measurements.

## lab | b-lab-04
Data are expected to follow $y = A x^n$. Which plot gives a straight line with slope $n$?
(A) $y$ against $x$
(B) $\ln y$ against $x$
(C) $\ln y$ against $\ln x$
(D) $y$ against $\ln x$
(E) $1/y$ against $x$
> C
? Taking logs: $\ln y = \ln A + n\ln x$. A semilog plot ($\ln y$ against $x$) straightens exponentials instead.

## lab | b-lab-05
An RC low-pass filter has $R = 1$ k$\Omega$ and $C = 1\ \mu$F. Its cutoff frequency is about
(A) 1 Hz
(B) 16 Hz
(C) 160 Hz
(D) 1 kHz
(E) 6.3 kHz
> C
? $f_c = 1/(2\pi RC) = 1/(2\pi \times 10^{-3}\ \mathrm{s}) \approx 160$ Hz.

## lab | b-lab-06
Two independent measured quantities, with uncertainties 0.3 and 0.4, are added. The uncertainty of the sum is
(A) 0.1
(B) 0.35
(C) 0.5
(D) 0.7
(E) 0.12
> C
? Independent uncertainties add in quadrature: $\sqrt{0.3^2 + 0.4^2} = 0.5$.

## sp | b-sp-01
What fraction of a radioactive sample remains after three half-lives?
(A) 1/3
(B) 1/6
(C) 1/8
(D) 1/9
(E) 1/27
> C
? Each half-life halves the amount: $(1/2)^3 = 1/8$.

## sp | b-sp-02
In $\beta^-$ decay of a nucleus, the atomic number $Z$ and mass number $A$ change as
(A) $Z + 1$, $A$ unchanged
(B) $Z - 1$, $A$ unchanged
(C) $Z$ unchanged, $A - 1$
(D) $Z - 2$, $A - 4$
(E) $Z + 1$, $A + 1$
> A
? A neutron turns into a proton, emitting an electron and an antineutrino: $Z$ rises by 1 while the nucleon number stays the same.

## sp | b-sp-03
Which process is forbidden by conservation laws?
(A) $n \to p + e^- + \bar\nu_e$
(B) $\pi^+ \to \mu^+ + \nu_\mu$
(C) $p \to e^+ + \gamma$
(D) $\mu^- \to e^- + \bar\nu_e + \nu_\mu$
(E) $\pi^0 \to \gamma + \gamma$
> C
? Proton decay to $e^+\gamma$ would change baryon number by $-1$ and lepton number by $-1$. The others conserve charge, baryon and lepton numbers.

## sp | b-sp-04
As the temperature of an intrinsic (undoped) semiconductor rises, its resistivity
(A) increases linearly
(B) decreases
(C) stays constant
(D) increases as $T^2$
(E) drops to zero at a critical temperature
> B
? More electrons are thermally excited across the band gap (density roughly $\propto e^{-E_g/2kT}$), so conductivity rises and resistivity falls. Metals behave the other way.

## sp | b-sp-05
The Fourier series of an odd periodic function contains
(A) only cosine terms
(B) only sine terms
(C) only a constant term
(D) both sine and cosine terms
(E) no terms
> B
? Sine is odd and cosine is even. An odd function has zero overlap with every cosine and with the constant.

## sp | b-sp-06
What are the eigenvalues of the matrix $\begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix}$?
(A) 0 and 1
(B) $+1$ and $-1$
(C) $+i$ and $-i$
(D) 1 and 1
(E) 0 and 2
> B
? $\det(M - \lambda I) = \lambda^2 - 1 = 0$. The trace 0 and determinant $-1$ agree with $\pm 1$. (This is the Pauli matrix $\sigma_x$.)

## sp | b-sp-07
The integral $\int_{-\infty}^{\infty} e^{-x^2}\,dx$ equals
(A) 1
(B) $\pi$
(C) $\sqrt{\pi}$
(D) $\sqrt{\pi/2}$
(E) 2
> C
? Squaring the integral and switching to polar coordinates gives $\pi$, so the integral is $\sqrt{\pi}$.

## sp | b-sp-08
X-rays of wavelength $\lambda$ reflect from crystal planes of spacing $d = \lambda$. At what glancing angle is the first-order Bragg peak?
(A) $15^\circ$
(B) $30^\circ$
(C) $45^\circ$
(D) $60^\circ$
(E) $90^\circ$
> B
? Bragg: $2d\sin\theta = n\lambda$. With $n = 1$ and $d = \lambda$, $\sin\theta = 1/2$, so $\theta = 30^\circ$.

## sp | b-sp-09
The binding energy per nucleon is largest near
(A) helium-4
(B) carbon-12
(C) iron-56
(D) lead-208
(E) uranium-238
> C
? The curve peaks near iron and nickel (about 8.8 MeV per nucleon). That is why fusion of light nuclei and fission of heavy ones both release energy.
`;
