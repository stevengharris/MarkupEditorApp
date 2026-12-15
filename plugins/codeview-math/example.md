# Math Plugin Example

Open this file in MarkupEditor with the Math plugin installed. Each valid `math` block below should render as an equation. Select a block and use the **Source** / **Equation** tabs to switch between the two views.

## A single equation

```math
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```

## Sums and integrals

```math
\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi} \qquad \sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
```

## Aligned lines

Use `align` or `aligned` to put more than one line in a block.

```math
\begin{aligned}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\varepsilon_0} \\
\nabla \cdot \mathbf{B} &= 0 \\
\nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t}
\end{aligned}
```

## Matrices and tables

```math
A = \begin{pmatrix} a_{11} & a_{12} \\ a_{21} & a_{22} \end{pmatrix}
\quad
\begin{array}{|c|c|} \hline p & \neg p \\ \hline \text{true} & \text{false} \\ \hline \end{array}
\quad
\boxed{E = mc^2}
```

## A numbered equation

```math
e^{i\pi} + 1 = 0 \tag{1}
```

## Invalid content falls back to Source

The block below is missing a closing brace. It should stay on **Source**, and the error appears in the app's side panel.

```math
\frac{1}{2
```
