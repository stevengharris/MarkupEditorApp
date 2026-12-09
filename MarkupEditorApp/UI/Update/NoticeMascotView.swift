//
//  NoticeMascotView.swift
//  MarkupEditorApp
//

import SwiftUI

/// A tilted sheet of yellow note paper with the MarkupEditor logo as its letterhead and a
/// handwritten "Reminder".
struct NoticeMascotView: View {

    static let paperSize = CGSize(width: 112, height: 100)
    /// Room around the paper for its tilt.
    static let size = CGSize(width: 140, height: 128)

    private static let ink = Color(red: 0.17, green: 0.23, blue: 0.40)

    var body: some View {
        paper
            .frame(width: Self.paperSize.width, height: Self.paperSize.height)
            .rotationEffect(.degrees(-15))
            .shadow(color: .black.opacity(0.25), radius: 2, x: 1, y: 2)
            .frame(width: Self.size.width, height: Self.size.height)
            .accessibilityHidden(true)
    }

    private var paper: some View {
        ZStack(alignment: .top) {
            TornPaper()
                .fill(Color(red: 1.0, green: 0.95, blue: 0.63))
            NoteRules()
                .clipShape(TornPaper())
            TornPaper()
                .stroke(Color.black.opacity(0.35), lineWidth: 0.75)
            VStack(spacing: 2) {
                Image("AppLogo")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 26, height: 26)
                Text("Reminder")
                    .font(.custom("Bradley Hand", size: 23))
                    .foregroundStyle(Self.ink)
                WavyUnderline()
                    .stroke(Self.ink, lineWidth: 1)
                    .frame(width: 78, height: 4)
            }
            .padding(.top, 8)
        }
    }
}

/// A rectangle with a straight top and a ragged torn bottom edge.
private nonisolated struct TornPaper: Shape {

    /// Depth of the tear at evenly spaced points along the bottom, from right to left.
    private let tear: [CGFloat] = [0, 6, -1, 8, 1, 7, -2, 9, 0, 6, -1, 8, 2, 6, -1, 7, 0]

    func path(in rect: CGRect) -> Path {
        let edge = rect.maxY - 9
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: edge))
        let steps = tear.count - 1
        for (index, depth) in tear.enumerated() {
            let x = rect.maxX - rect.width * CGFloat(index) / CGFloat(steps)
            path.addLine(to: CGPoint(x: x, y: edge + depth))
        }
        path.closeSubpath()
        return path
    }
}

/// A short hand-drawn wave.
private nonisolated struct WavyUnderline: Shape {

    func path(in rect: CGRect) -> Path {
        var path = Path()
        let waves = 4
        let step = rect.width / CGFloat(waves)
        path.move(to: CGPoint(x: rect.minX, y: rect.midY))
        for wave in 0..<waves {
            let x = rect.minX + step * CGFloat(wave)
            let peak: CGFloat = wave.isMultiple(of: 2) ? rect.minY : rect.maxY
            path.addQuadCurve(to: CGPoint(x: x + step, y: rect.midY), control: CGPoint(x: x + step / 2, y: peak))
        }
        return path
    }
}

/// Faint ruled lines below the title, like a notepad.
private nonisolated struct NoteRules: View {

    var body: some View {
        Canvas { context, size in
            var y: CGFloat = 66
            while y < size.height {
                var line = Path()
                line.move(to: CGPoint(x: 0, y: y))
                line.addLine(to: CGPoint(x: size.width, y: y))
                context.stroke(line, with: .color(Color(red: 0.45, green: 0.6, blue: 0.85).opacity(0.55)), lineWidth: 0.75)
                y += 11
            }
        }
    }
}

#Preview {
    NoticeMascotView()
        .padding()
}
