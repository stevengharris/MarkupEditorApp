//
//  UpdateNoticeAlert.swift
//  MarkupEditorApp
//

import SwiftUI
import MarkupEditorAppLib

/// Tells someone who has just updated that in-app updates need a subscription, once for the new
/// build. It waits until the document window is up, and for the start-up subscription check, so it
/// never appears during launch and never asks the site a second time.
struct UpdateNoticeAlert: ViewModifier {

    @State private var notice: UpdateNotice.Content?
    @State private var connectRequested = false
    @State private var isConnecting = false

    func body(content: Content) -> some View {
        content
            .task {
                notice = await MarkupEditorApp.updateNotice.claim(
                    after: MarkupEditorApp.subscriptionCheck,
                    state: { SubscriptionModel.shared.state })
            }
            .sheet(item: $notice, onDismiss: showConnectIfRequested) { notice in
                UpdateNoticeSheet(
                    content: notice,
                    subscribe: { SubscriptionModel.openDownloadsPage() },
                    connect: { connectRequested = true })
            }
            .sheet(isPresented: $isConnecting) {
                ConnectSubscriptionSheet()
            }
    }

    /// The connect sheet follows once this one has gone, since one sheet can't present another.
    private func showConnectIfRequested() {
        guard connectRequested else { return }
        connectRequested = false
        isConnecting = true
    }
}

/// The notice itself: the text and its three choices in a speech bubble, with the mascot below.
private struct UpdateNoticeSheet: View {

    @Environment(\.dismiss) private var dismiss
    let content: UpdateNotice.Content
    let subscribe: () -> Void
    let connect: () -> Void

    private static let tailHeight: CGFloat = 16
    private static let mascotInset: CGFloat = 24

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            bubble
            NoticeMascotView()
                .padding(.leading, Self.mascotInset)
                .padding(.top, -2)
        }
        .padding(20)
        .frame(width: 480)
    }

    private var bubble: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("MarkupEditor Updated")
                .font(.headline)
            Text(content.message)
                .fixedSize(horizontal: false, vertical: true)
            HStack {
                Spacer()
                Button("Not Now", role: .cancel) { dismiss() }
                Button("Subscribe…") {
                    subscribe()
                    dismiss()
                }
                .keyboardShortcut(content.connectTitle == nil ? .defaultAction : nil)
                if let connectTitle = content.connectTitle {
                    Button(connectTitle) {
                        connect()
                        dismiss()
                    }
                    .keyboardShortcut(.defaultAction)
                }
            }
        }
        .padding(.init(top: 16, leading: 18, bottom: 16 + Self.tailHeight, trailing: 18))
        // The bubble is a light yellow note whatever the appearance, so its text and buttons stay light too.
        .environment(\.colorScheme, .light)
        .background {
            BubbleShape(tailHeight: Self.tailHeight, tailTipX: Self.mascotInset + NoticeMascotView.size.width / 2)
                .fill(Color(red: 1.0, green: 1.0, blue: 0.88))
            BubbleShape(tailHeight: Self.tailHeight, tailTipX: Self.mascotInset + NoticeMascotView.size.width / 2)
                .stroke(Color.black.opacity(0.75), lineWidth: 1)
        }
    }
}

/// A rounded rectangle with a tail on its bottom edge, whose tip is `tailTipX` from the left.
private nonisolated struct BubbleShape: Shape {

    let tailHeight: CGFloat
    let tailTipX: CGFloat
    private let cornerRadius: CGFloat = 12
    private let tailWidth: CGFloat = 24

    func path(in rect: CGRect) -> Path {
        let body = CGRect(x: rect.minX, y: rect.minY, width: rect.width, height: rect.height - tailHeight)
        let baseY = body.maxY - 1
        var tail = Path()
        tail.move(to: CGPoint(x: rect.minX + tailTipX + 4, y: baseY))
        tail.addLine(to: CGPoint(x: rect.minX + tailTipX + 4 + tailWidth, y: baseY))
        tail.addLine(to: CGPoint(x: rect.minX + tailTipX, y: rect.maxY))
        tail.closeSubpath()
        return Path(roundedRect: body, cornerRadius: cornerRadius).union(tail)
    }
}

extension View {
    func updateNoticeAlert() -> some View {
        modifier(UpdateNoticeAlert())
    }
}

#Preview("Not connected") {
    if let content = UpdateNotice.content(for: .disconnected) {
        UpdateNoticeSheet(content: content, subscribe: {}, connect: {})
    }
}

#Preview("Connected, no subscription") {
    if let content = UpdateNotice.content(for: .connected(Member(email: "a@example.test", status: .free))) {
        UpdateNoticeSheet(content: content, subscribe: {}, connect: {})
    }
}
