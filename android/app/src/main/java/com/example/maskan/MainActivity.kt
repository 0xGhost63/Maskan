package com.example.maskan

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.maskan.data.model.PortalRole
import com.example.maskan.ui.screens.DeveloperConsoleScreen
import com.example.maskan.ui.screens.LandingScreen
import com.example.maskan.ui.screens.OwnerConsoleScreen
import com.example.maskan.ui.screens.PortalAuthScreen
import com.example.maskan.ui.screens.SafepayCheckoutScreen
import com.example.maskan.ui.screens.StudentConsoleScreen
import com.example.maskan.ui.theme.MaskanTheme
import com.example.maskan.ui.theme.MaskanThemeExtras
import com.example.maskan.ui.viewmodel.AppRoute
import com.example.maskan.ui.viewmodel.MaskanViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val vm: MaskanViewModel = viewModel()
            val ui by vm.uiState.collectAsStateWithLifecycle()
            val snackbarHostState = remember { SnackbarHostState() }

            LaunchedEffect(ui.toast) {
                val toast = ui.toast ?: return@LaunchedEffect
                snackbarHostState.showSnackbar(
                    message = toast.message,
                    duration = SnackbarDuration.Short,
                )
                vm.clearToast()
            }

            MaskanTheme(darkTheme = ui.isDark) {
                val ext = MaskanThemeExtras.colors
                androidx.compose.material3.Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = androidx.compose.material3.MaterialTheme.colorScheme.background,
                    contentColor = androidx.compose.material3.MaterialTheme.colorScheme.onBackground,
                ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    AnimatedContent(
                        targetState = ui.route,
                        transitionSpec = { fadeIn() togetherWith fadeOut() },
                        label = "maskan_route",
                    ) { route ->
                        when (route) {
                            is AppRoute.Landing -> LandingScreen(
                                isDark = ui.isDark,
                                onToggleTheme = vm::toggleTheme,
                                onSignIn = { vm.navigate(AppRoute.Auth(isSignUp = false, role = PortalRole.STUDENT)) },
                                onSignUp = { vm.navigate(AppRoute.Auth(isSignUp = true, role = PortalRole.STUDENT)) },
                                onEnterDemo = vm::enterDemoRole,
                            )

                            is AppRoute.Auth -> PortalAuthScreen(
                                isDark = ui.isDark,
                                initialSignUp = route.isSignUp,
                                initialRole = route.role,
                                hostels = ui.maskanState.hostels,
                                onToggleTheme = vm::toggleTheme,
                                onBack = vm::navigateBack,
                                onLogin = vm::login,
                                onSignUp = vm::signUp,
                                onEnterDemoAccount = vm::authenticate,
                            )

                            is AppRoute.SafepayCheckout -> SafepayCheckoutScreen(
                                target = route.target,
                                onBack = vm::navigateBack,
                                onAuthorize = { channel -> vm.completeSafepaySandbox(route.target, channel, route.returnRole) },
                            )

                            is AppRoute.Console -> when (route.role) {
                                PortalRole.OWNER -> OwnerConsoleScreen(
                                    isDark = ui.isDark,
                                    state = ui.maskanState,
                                    selectedHostelId = ui.selectedHostelId,
                                    onSelectHostel = vm::selectHostel,
                                    onToggleTheme = vm::toggleTheme,
                                    onResetDemo = vm::resetDemo,
                                    onSignOut = vm::signOut,
                                    onReviewRegistration = vm::reviewRegistration,
                                    onAssignBed = vm::assignBed,
                                    onCheckoutBed = vm::checkoutBed,
                                    onReviewVehicle = vm::reviewVehicle,
                                    onGateEvent = vm::recordGateEvent,
                                    onGenerateInvoices = vm::generateMonthlyInvoices,
                                    onVerifyPayment = vm::verifyPayment,
                                    onReversePayment = vm::reversePayment,
                                    onRefundDeposit = vm::refundDeposit,
                                    onRegisterStudent = { hid, name, phone, cnic, inst, gName, gPhone, gOcc, addr, bg, optIn ->
                                        vm.registerStudent(hid, name, phone, cnic, inst, gName, gPhone, gOcc, addr, bg, optIn, linkToSession = false)
                                    },
                                    onRegisterHostel = vm::registerHostel,
                                    onRedeemToken = vm::redeemMealToken,
                                    onDeleteOrder = vm::deleteMealOrder,
                                    onTransitionRequest = vm::transitionRequest,
                                    onPublishAnnouncement = vm::publishAnnouncement,
                                    onPaySalary = vm::payStaffSalary,
                                    onRecordExpense = vm::recordExpense,
                                )

                                PortalRole.STUDENT -> StudentConsoleScreen(
                                    isDark = ui.isDark,
                                    session = ui.session ?: return@AnimatedContent,
                                    state = ui.maskanState,
                                    onToggleTheme = vm::toggleTheme,
                                    onSignOut = vm::signOut,
                                    onOpenSafepay = { target -> vm.openSafepayCheckout(target, PortalRole.STUDENT) },
                                    onSubmitProof = vm::submitPaymentProof,
                                    onOrderMeal = vm::orderMeal,
                                    onCreateRequest = vm::createRequest,
                                    onAcknowledgeRule = vm::acknowledgeRule,
                                    onUpdateCheckIn = vm::updateSafetyCheckIn,
                                    onSubmitVehicle = vm::submitVehicle,
                                    onRegisterProfile = { hid, name, phone, cnic, inst, gName, gPhone, gOcc, addr, bg, optIn ->
                                        vm.registerStudent(hid, name, phone, cnic, inst, gName, gPhone, gOcc, addr, bg, optIn, linkToSession = true)
                                    },
                                )

                                PortalRole.DEVELOPER -> DeveloperConsoleScreen(
                                    isDark = ui.isDark,
                                    state = ui.maskanState,
                                    onToggleTheme = vm::toggleTheme,
                                    onSignOut = vm::signOut,
                                    onToggleHostelStatus = vm::toggleHostelStatus,
                                    onRetryJob = vm::retryJob,
                                    onGrantAction = vm::approveOrRevokeGrant,
                                )
                            }
                        }
                    }

                    SnackbarHost(
                        hostState = snackbarHostState,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .windowInsetsPadding(WindowInsets.safeDrawing)
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                    ) { data ->
                        Snackbar(
                            snackbarData = data,
                            containerColor = ext.indigoContainer,
                            contentColor = ext.onIndigoContainer,
                        )
                    }
                }
                }
            }
        }
    }
}
